const path = require('path');
const ts = require('typescript');
const { expect } = require('chai');

const lib = require('..');

const TYPES_PATH = path.join(__dirname, '..', 'index.d.ts');

describe('index.d.ts', function () {
    let program, checker, typedExports;

    before(function () {
        this.timeout(30000);
        program = ts.createProgram([TYPES_PATH], {
            noEmit: true,
            strict: true,
            // InterfaceController is imported from a file without types
            noImplicitAny: false,
            module: ts.ModuleKind.Node16,
            target: ts.ScriptTarget.ES2022,
        });
        checker = program.getTypeChecker();
        typedExports = checker.getExportsOfModule(
            checker.getSymbolAtLocation(program.getSourceFile(TYPES_PATH)),
        );
    });

    it('compiles', function () {
        this.timeout(30000);
        const errors = ts
            .getPreEmitDiagnostics(program, program.getSourceFile(TYPES_PATH))
            .map(({ messageText }) =>
                ts.flattenDiagnosticMessageText(messageText, '\n'),
            );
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
            .flatMap(({ name, members }) =>
                [...members.values()]
                    .filter(
                        (member) =>
                            member.flags & ts.SymbolFlags.Property &&
                            checker.getTypeOfSymbol(member).getCallSignatures()
                                .length,
                    )
                    .map((member) => `${name}.${member.name}`),
            );
        expect(properties).to.deep.equal([]);
    });

    it('has the same enum values as the library', function () {
        const enums = typedExports.filter(
            ({ flags }) => flags & ts.SymbolFlags.Enum,
        );
        expect(enums).to.not.have.length(0);
        for (const { name, exports } of enums) {
            for (const [key, value] of Object.entries(lib[name])) {
                const member = exports.get(key);
                expect(member, `${name}.${key}`).to.not.equal(undefined);
                expect(
                    checker.getConstantValue(member.valueDeclaration),
                    `${name}.${key}`,
                ).to.equal(value);
            }
        }
    });
});
