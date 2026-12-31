const fs = require('fs');
const os = require('os');
const path = require('path');
const { expect } = require('chai');

const { LocalAuth } = require('../..');

describe('LocalAuth', function () {
    let dataPath;

    beforeEach(function () {
        dataPath = fs.mkdtempSync(path.join(os.tmpdir(), 'wwebjs-local-'));
    });

    afterEach(function () {
        fs.rmSync(dataPath, { recursive: true, force: true });
    });

    const setup = (clientId, puppeteer = {}) => {
        const auth = new LocalAuth({ clientId, dataPath });
        auth.setup({ options: { puppeteer } });
        return auth;
    };

    it('accepts letters, numbers, underscores and hyphens', function () {
        for (const clientId of ['client', 'Client_1-a', '123', undefined]) {
            expect(new LocalAuth({ clientId }).clientId).to.equal(clientId);
        }
    });

    it('rejects ids that are unsafe as a folder name', function () {
        for (const clientId of ['../other', 'a/b', 'a\\b', 'a b', 'a.b']) {
            expect(() => new LocalAuth({ clientId }), clientId).to.throw(
                'Invalid clientId',
            );
        }
    });

    it('gives each client its own browser profile', async function () {
        for (const [clientId, folder] of [
            ['one', 'session-one'],
            ['two', 'session-two'],
            [undefined, 'session'],
        ]) {
            const auth = setup(clientId, { headless: false });
            await auth.beforeBrowserInitialized();

            const userDataDir = path.join(dataPath, folder);
            expect(auth.client.options.puppeteer).to.deep.equal({
                headless: false,
                userDataDir,
            });
            expect(fs.existsSync(userDataDir)).to.equal(true);
        }
    });

    it('rejects a userDataDir set by the user', async function () {
        const error = await setup('one', { userDataDir: '/elsewhere' })
            .beforeBrowserInitialized()
            .catch((e) => e);
        expect(error).to.be.an('error');
        expect(error.message).to.include('user-supplied userDataDir');
    });

    it('removes only its own session on logout', async function () {
        const one = setup('one');
        const two = setup('two');
        await one.beforeBrowserInitialized();
        await two.beforeBrowserInitialized();

        await one.logout();

        expect(fs.readdirSync(dataPath)).to.deep.equal(['session-two']);
    });
});
