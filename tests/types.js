const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { expect } = require('chai');

const lib = require('..');

const ROOT = path.join(__dirname, '..');
const TYPES_PATH = path.join(ROOT, 'index.d.ts');
const TSC = path.join(
    path.dirname(require.resolve('typescript/package.json')),
    'bin',
    'tsc',
);

// "Class defines instance member property, but extended class defines it as
// instance member function"
const METHOD_TYPED_AS_PROPERTY = 'TS2425';

const isClass = (value) => typeof value === 'function';
const isEnum = (value) =>
    typeof value === 'object' &&
    Object.values(value).every((v) => ['string', 'number'].includes(typeof v));
const libEntries = (predicate) =>
    Object.entries(lib).filter(([, value]) => predicate(value));

const methodNames = ({ prototype }) =>
    Object.entries(Object.getOwnPropertyDescriptors(prototype))
        .filter(([name, { value }]) => name !== 'constructor' && value)
        .map(([name]) => name);

const libNames = Object.keys(lib)
    .map((name) => JSON.stringify(name))
    .join(' | ');

const SOURCES = {
    'exports.cts': Object.keys(lib).map(
        (name) => `export import ${name} = WAWebJS.${name};`,
    ),
    'values.cts': [
        `type Missing = Exclude<keyof typeof WAWebJS, ${libNames}>;`,
        'export const missing: Record<Missing, never> = {};',
    ],
    'overrides.cts': libEntries(isClass).flatMap(([name, value]) => [
        `export declare class ${name} extends WAWebJS.${name} {`,
        ...methodNames(value).map((method) => `${method}(...args: any): any;`),
        '}',
    ]),
    'enums.cts': libEntries(isEnum).flatMap(([name, members]) =>
        Object.entries(members).map(
            ([key, value]) =>
                `export const ${name}_${key}: \`\${WAWebJS.${name}.${key} & ${typeof value}}\` = '${value}';`,
        ),
    ),
};

describe('index.d.ts', function () {
    let dir, errors;

    const errorsIn = (file) =>
        errors
            .filter((error) => error.file === file)
            .map(({ message }) => message);
    const errorsInSource = (name) => errorsIn(path.join(dir, name));

    before(function () {
        this.timeout(60000);
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wwebjs-types-'));
        const header = `import WAWebJS = require(${JSON.stringify(path.join(ROOT, 'index'))});`;
        const files = Object.entries(SOURCES).map(([name, lines]) => {
            const file = path.join(dir, name);
            fs.writeFileSync(file, [header, ...lines].join('\n'));
            return file;
        });

        const { error, stdout, stderr } = spawnSync(
            process.execPath,
            [
                TSC,
                '--noEmit',
                '--strict',
                // InterfaceController is imported from a file without types
                '--noImplicitAny',
                'false',
                '--module',
                'node16',
                '--target',
                'es2022',
                '--types',
                'node',
                '--pretty',
                'false',
                TYPES_PATH,
                ...files,
            ],
            { cwd: ROOT, encoding: 'utf8' },
        );
        if (error) throw error;
        // Errors without a location mean that the compiler could not run
        if (stderr || /^error TS/m.test(stdout))
            throw new Error(stderr || stdout);

        errors = [
            ...stdout.matchAll(/^(.+)\(\d+,\d+\): error (TS\d+: .+)$/gm),
        ].map(([, file, message]) => ({
            file: path.resolve(ROOT, file),
            message: message.trim(),
        }));
    });

    after(function () {
        fs.rmSync(dir, { recursive: true, force: true });
    });

    it('compiles', function () {
        expect(errorsIn(TYPES_PATH)).to.deep.equal([]);
    });

    it('describes everything the library exports', function () {
        expect(errorsInSource('exports.cts')).to.deep.equal([]);
    });

    it('only describes values that the library exports', function () {
        expect(errorsInSource('values.cts')).to.deep.equal([]);
    });

    it('lets subclasses override class methods', function () {
        const properties = errorsInSource('overrides.cts').filter((message) =>
            message.startsWith(METHOD_TYPED_AS_PROPERTY),
        );
        expect(properties).to.deep.equal([]);
    });

    it('has the same enum values as the library', function () {
        expect(SOURCES['enums.cts']).to.not.have.length(0);
        expect(errorsInSource('enums.cts')).to.deep.equal([]);
    });
});
