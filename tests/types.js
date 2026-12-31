const path = require('path');
const { expect } = require('chai');

const lib = require('..');

const NODE_MAJOR = Number(process.versions.node.split('.')[0]);
const TYPES_PATH = path.join(__dirname, '..', 'index.d.ts');

describe('index.d.ts', function () {
    let ts, api, program, checker, typedExports;

    before(async function () {
        // The TypeScript API needs Node.js 20.16 or later
        if (NODE_MAJOR < 22) this.skip();
        this.timeout(30000);
        ts = await import('typescript/sync');
        api = new ts.API({ cwd: path.dirname(TYPES_PATH) });
        program = api.createProgram([TYPES_PATH], {
            noEmit: true,
            strict: true,
            // InterfaceController is imported from a file without types
            noImplicitAny: false,
            module: ts.ModuleKind.Node16,
            target: ts.ScriptTarget.ES2022,
            types: ['node'],
        });
        checker = program.getProject().checker;
        typedExports = checker.getExportsOfModule(
            checker.getSymbolAtLocation(program.getSourceFile(TYPES_PATH)),
        );
    });

    after(function () {
        api?.close();
    });

    it('compiles', function () {
        this.timeout(30000);
        const errors = [
            ...program.getProgramDiagnostics(),
            ...program.getGlobalDiagnostics(),
            ...program.getSyntacticDiagnostics(TYPES_PATH),
            ...program.getSemanticDiagnostics(TYPES_PATH),
        ].map((diagnostic) => ts.flattenDiagnosticMessage(diagnostic, '\n'));
        expect(errors).to.deep.equal([]);
    });

    it('describes everything the library exports', function () {
        const typed = typedExports.map(({ name }) => name);
        const untyped = Object.keys(lib).filter(
            (name) => !typed.includes(name),
        );
        expect(untyped).to.deep.equal([]);
    });

    it('only describes values that the library exports', function () {
        const missing = typedExports
            .filter(({ flags }) => flags & ts.SymbolFlags.Value)
            .map(({ name }) => name)
            .filter((name) => !(name in lib));
        expect(missing).to.deep.equal([]);
    });

    it('lets subclasses override class methods', function () {
        const properties = typedExports
            .filter(({ flags }) => flags & ts.SymbolFlags.Class)
            .flatMap((symbol) =>
                [...symbol.getMembers().values()]
                    .filter(
                        (member) =>
                            member.flags & ts.SymbolFlags.Property &&
                            checker.getTypeOfSymbol(member).getCallSignatures()
                                .length,
                    )
                    .map((member) => `${symbol.name}.${member.name}`),
            );
        expect(properties).to.deep.equal([]);
    });

    it('has the same enum values as the library', function () {
        const enums = typedExports.filter(
            ({ flags }) => flags & ts.SymbolFlags.Enum,
        );
        expect(enums).to.not.have.length(0);
        for (const symbol of enums) {
            const { name } = symbol;
            const members = symbol.getExports();
            for (const [key, value] of Object.entries(lib[name])) {
                const member = members.get(key);
                expect(member, `${name}.${key}`).to.not.equal(undefined);
                expect(
                    checker.getConstantValue(member.valueDeclaration.resolve()),
                    `${name}.${key}`,
                ).to.equal(value);
            }
        }
    });
});
