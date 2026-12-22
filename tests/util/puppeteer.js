const { expect } = require('chai');
const sinon = require('sinon');

const { exposeFunctionIfAbsent } = require('../../src/util/Puppeteer');

/**
 * Page double that keeps the two Puppeteer behaviors this helper depends on:
 * a name stays registered after a failed exposeFunction, so exposing it again
 * throws, and the main frame gets the binding even if another frame fails.
 */
function createPage({ error, bound = true } = {}) {
    const registered = new Set();
    const mainFrame = new Set();
    return {
        mainFrame,
        evaluate: sinon.spy(async (_fn, name) => mainFrame.has(name)),
        exposeFunction: sinon.spy(async (name) => {
            if (registered.has(name)) {
                throw new Error(`window['${name}'] already exists!`);
            }
            registered.add(name);
            if (bound) mainFrame.add(name);
            if (error) throw error;
        }),
        waitForFunction: sinon.spy(async (predicate, _options, name) => {
            const window = Object.fromEntries(
                [...mainFrame].map((key) => [key, () => {}]),
            );
            sinon.define(globalThis, 'window', window);
            try {
                if (!predicate(name)) throw new Error('Waiting failed');
            } finally {
                sinon.restore();
            }
        }),
    };
}

const rejection = (promise) =>
    promise.then(
        () => undefined,
        (error) => error,
    );

describe('exposeFunctionIfAbsent', function () {
    const name = 'onAddMessageEvent';
    const fn = () => {};

    it('exposes a missing function', async function () {
        const page = createPage();
        await exposeFunctionIfAbsent(page, name, fn);
        expect(page.exposeFunction.calledOnceWithExactly(name, fn)).to.equal(
            true,
        );
        expect(page.waitForFunction.called).to.equal(false);
    });

    it('does nothing when the function already exists', async function () {
        const page = createPage();
        page.mainFrame.add(name);
        await exposeFunctionIfAbsent(page, name, fn);
        expect(page.exposeFunction.called).to.equal(false);
    });

    it('succeeds when only an iframe failed', async function () {
        const messages = [
            'Protocol error (Runtime.addBinding): Target closed',
            'Protocol error (Page.addScriptToEvaluateOnNewDocument): Target closed',
            'Protocol error (Runtime.addBinding): Session closed. Most likely the iframe has been closed.',
        ];
        for (const message of messages) {
            const page = createPage({ error: new Error(message) });
            await exposeFunctionIfAbsent(page, name, fn);
            expect(page.exposeFunction.calledOnce, message).to.equal(true);
        }
    });

    it('rethrows the original error when the main frame has no binding', async function () {
        const error = new Error('Protocol error: Target closed');
        const page = createPage({ error, bound: false });
        expect(
            await rejection(exposeFunctionIfAbsent(page, name, fn)),
        ).to.equal(error);
    });

    it('rethrows unrelated errors without waiting', async function () {
        const error = new Error('Something else broke');
        const page = createPage({ error });
        expect(
            await rejection(exposeFunctionIfAbsent(page, name, fn)),
        ).to.equal(error);
        expect(page.waitForFunction.called).to.equal(false);
    });
});
