const { expect } = require('chai');

const { Message } = require('../../src/structures');

const message = (data) =>
    new Message(null, {
        id: {
            fromMe: false,
            remote: '123456789@lid',
            id: '3EB0ABCDEF',
            _serialized: 'false_123456789@lid_3EB0ABCDEF',
        },
        from: '123456789@lid',
        to: '987654321@c.us',
        ...data,
    });

describe('Message mentions', function () {
    it('keeps mentionedIds as serialized strings', function () {
        const msg = message({
            mentionedJidList: ['111111111@c.us', '222222222@c.us'],
        });
        expect(msg.mentionedIds).to.deep.equal([
            '111111111@c.us',
            '222222222@c.us',
        ]);
    });

    it('serializes wid objects in mentionedIds, as sent for quoted messages', function () {
        const msg = message({
            mentionedJidList: [
                {
                    server: 'c.us',
                    user: '111111111',
                    _serialized: '111111111@c.us',
                },
                {
                    server: 'c.us',
                    user: '222222222',
                    _serialized: '222222222@c.us',
                },
            ],
        });
        expect(msg.mentionedIds).to.deep.equal([
            '111111111@c.us',
            '222222222@c.us',
        ]);
    });

    it('serializes wid objects that use $1 instead of _serialized', function () {
        const msg = message({
            mentionedJidList: [
                { server: 'c.us', user: '111111111', $1: '111111111@c.us' },
            ],
        });
        expect(msg.mentionedIds).to.deep.equal(['111111111@c.us']);
    });

    it('defaults to an empty array when there are no mentions', function () {
        expect(message({}).mentionedIds).to.deep.equal([]);
    });
});
