const { expect } = require('chai');
const webp = require('node-webpmux');

const Util = require('../../src/util/Util');
const MessageMedia = require('../../src/structures/MessageMedia');

const WEBP_1X1 = 'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
const EXIF_HEADER_LENGTH = 22;

describe('Util', function () {
    describe('mergeDefault', function () {
        it('fills in missing and undefined options', function () {
            const merged = Util.mergeDefault(
                { retries: 0, strict: false },
                { strict: undefined },
            );
            expect(merged).to.deep.equal({ retries: 0, strict: false });
        });

        it('keeps falsy options the user set', function () {
            const given = { headless: false, viewport: null, retries: 0 };
            const merged = Util.mergeDefault(
                { headless: true, viewport: {}, retries: 5 },
                { ...given },
            );
            expect(merged).to.deep.equal(given);
        });

        it('merges nested options and keeps unknown ones', function () {
            const merged = Util.mergeDefault(
                { puppeteer: { headless: true, defaultViewport: null } },
                { puppeteer: { headless: false, args: ['--no-sandbox'] } },
            );
            expect(merged).to.deep.equal({
                puppeteer: {
                    headless: false,
                    defaultViewport: null,
                    args: ['--no-sandbox'],
                },
            });
        });

        it('returns the defaults when no options are given', function () {
            const defaults = { retries: 0 };
            expect(Util.mergeDefault(defaults, undefined)).to.equal(defaults);
        });
    });

    describe('formatToWebpSticker', function () {
        it('stores the sticker metadata in the image', async function () {
            const sticker = await Util.formatToWebpSticker(
                new MessageMedia('image/webp', WEBP_1X1),
                { name: 'Pack ñ', author: 'Author', categories: ['😀'] },
            );

            const image = new webp.Image();
            await image.load(Buffer.from(sticker.data, 'base64'));
            const json = image.exif.subarray(EXIF_HEADER_LENGTH);

            expect(image.exif.readUIntLE(14, 4)).to.equal(json.length);
            expect(JSON.parse(json.toString())).to.include({
                'sticker-pack-name': 'Pack ñ',
                'sticker-pack-publisher': 'Author',
            });
            expect(JSON.parse(json.toString()).emojis).to.deep.equal(['😀']);
        });

        it('leaves a webp image alone without metadata', async function () {
            const sticker = await Util.formatToWebpSticker(
                new MessageMedia('image/webp', WEBP_1X1),
                {},
            );
            expect(sticker.data).to.equal(WEBP_1X1);
        });

        it('rejects media that is not an image or video', async function () {
            const error = await Util.formatToWebpSticker(
                new MessageMedia('audio/ogg', ''),
                {},
            ).catch((e) => e);
            expect(error).to.be.an('error');
            expect(error.message).to.equal('Invalid media format');
        });
    });
});
