const { expect } = require('chai');
const sinon = require('sinon');

const { LoadUtils } = require('../../src/util/Injected/Utils');

const MODULE = 'WAWebChatForwardMessage';
const SCREEN = 'WAWebForwardMessageFlow.react';

describe('WWebJS.requireLazy', function () {
    let originalWindow;
    let modules;
    let load;
    let loadScreen;

    beforeEach(function () {
        originalWindow = global.window;
        load = sinon.stub().resolves();
        loadScreen = sinon.stub().returns({ load });
        modules = { JSResourceForInteraction: loadScreen };
        global.window = { require: (name) => modules[name] };
        LoadUtils();
    });

    afterEach(function () {
        sinon.restore();
        global.window = originalWindow;
    });

    const requireLazyError = () =>
        global.window.WWebJS.requireLazy(MODULE).then(
            () => null,
            (error) => error,
        );

    it('returns a module that is already there without loading anything', async function () {
        modules[MODULE] = { forwardMessages() {} };

        expect(await global.window.WWebJS.requireLazy(MODULE)).to.equal(
            modules[MODULE],
        );
        expect(loadScreen.called).to.equal(false);
    });

    it('loads the screen that has the module', async function () {
        const lazyModule = { forwardMessages() {} };
        load.callsFake(async () => {
            modules[MODULE] = lazyModule;
        });

        expect(await global.window.WWebJS.requireLazy(MODULE)).to.equal(
            lazyModule,
        );
        expect(loadScreen.args).to.deep.equal([[SCREEN]]);
    });

    it('names the module and screen when the module is not in it', async function () {
        const error = await requireLazyError();

        expect(error.message).to.include(MODULE).and.include(SCREEN);
    });

    it('gives up when the screen never loads', async function () {
        const clock = sinon.useFakeTimers();
        load.returns(new Promise(() => {}));

        const pending = requireLazyError();
        await clock.tickAsync(30000);

        expect((await pending).message)
            .to.include(MODULE)
            .and.include(SCREEN);
    });
});
