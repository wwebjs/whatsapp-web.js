const { expect } = require('chai');

const { Message, PollVote, Reaction } = require('../../src/structures');

const SERIALIZED = 'false_123456789@lid_3EB0ABCDEF';
const baseKey = { fromMe: false, remote: '123456789@lid', id: '3EB0ABCDEF' };

const message = (data) =>
    new Message(null, {
        id: { ...baseKey, _serialized: SERIALIZED },
        from: '123456789@lid',
        to: '987654321@c.us',
        ...data,
    });

const exposedKeys = {
    'Reaction.id': (key) => new Reaction(null, { msgKey: key }).id,
    'Reaction.msgId': (key) => new Reaction(null, { parentMsgKey: key }).msgId,
    'PollVote.parentMsgKey': (key) =>
        new PollVote(null, { selectedOptionLocalIds: [], parentMsgKey: key })
            .parentMsgKey,
    'Message.id': (key) => message({ id: key }).id,
    'Message.latestEditMsgKey': (key) =>
        message({ latestEditMsgKey: key }).latestEditMsgKey,
    'Message.protocolMessageKey': (key) =>
        message({ protocolMessageKey: key }).protocolMessageKey,
};

describe('Message keys', function () {
    it('have _serialized when WhatsApp sends $1', function () {
        for (const [name, build] of Object.entries(exposedKeys)) {
            const key = build({ ...baseKey, $1: SERIALIZED });
            expect(key, name).to.include({
                ...baseKey,
                _serialized: SERIALIZED,
            });
        }
    });

    it('are unchanged when WhatsApp sends _serialized', function () {
        for (const [name, build] of Object.entries(exposedKeys)) {
            const key = { ...baseKey, _serialized: SERIALIZED };
            expect(build(key), name).to.equal(key);
        }
    });

    it('are left alone when they are strings or missing', function () {
        expect(exposedKeys['Reaction.msgId'](SERIALIZED)).to.equal(SERIALIZED);
        expect(exposedKeys['Reaction.msgId'](undefined)).to.equal(undefined);
    });
});
