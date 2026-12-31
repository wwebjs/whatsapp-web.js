const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { expect } = require('chai');

const { createWebCache } = require('../../src/webCache/WebCacheFactory');
const { VersionResolveError } = require('../../src/webCache/WebCache');

const VERSION = '2.3000.1017054665';
const HTML = '<html>ñ</html>';

const rejection = (promise) =>
    promise.then(
        () => undefined,
        (error) => error,
    );

describe('Web version cache', function () {
    describe('local', function () {
        let folder;

        beforeEach(function () {
            folder = fs.mkdtempSync(path.join(os.tmpdir(), 'wwebjs-cache-'));
        });

        afterEach(function () {
            fs.rmSync(folder, { recursive: true, force: true });
        });

        it('returns the version it saved', async function () {
            const options = { path: path.join(folder, 'new', 'folder') };
            await createWebCache('local', options).persist(HTML, VERSION);
            const cache = createWebCache('local', options);
            expect(await cache.resolve(VERSION)).to.equal(HTML);
        });

        it('returns null for a missing version', async function () {
            const cache = createWebCache('local', { path: folder });
            expect(await cache.resolve(VERSION)).to.equal(null);
        });

        it('throws for a missing version when strict', async function () {
            const cache = createWebCache('local', {
                path: folder,
                strict: true,
            });
            expect(await rejection(cache.resolve(VERSION))).to.be.instanceOf(
                VersionResolveError,
            );
        });
    });

    describe('remote', function () {
        let server, remotePath;

        before(function (done) {
            server = http.createServer((req, res) => {
                res.statusCode = req.url === `/${VERSION}.html` ? 200 : 404;
                res.end(HTML);
            });
            server.listen(0, '127.0.0.1', () => {
                remotePath = `http://127.0.0.1:${server.address().port}/{version}.html`;
                done();
            });
        });

        after(function (done) {
            server.close(done);
        });

        it('downloads the requested version', async function () {
            const cache = createWebCache('remote', { remotePath });
            expect(await cache.resolve(VERSION)).to.equal(HTML);
        });

        it('returns null for a missing version', async function () {
            const cache = createWebCache('remote', { remotePath });
            expect(await cache.resolve('1.0')).to.equal(null);
        });

        it('throws for a missing version when strict', async function () {
            const cache = createWebCache('remote', {
                remotePath,
                strict: true,
            });
            expect(await rejection(cache.resolve('1.0'))).to.be.instanceOf(
                VersionResolveError,
            );
        });

        it('requires a remotePath', function () {
            expect(() => createWebCache('remote', {})).to.throw('remotePath');
        });
    });

    it('rejects an unknown type', function () {
        expect(() => createWebCache('other')).to.throw('Invalid WebCache type');
    });
});
