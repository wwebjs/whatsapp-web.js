const { expect } = require('chai');

const {
    Base,
    ClientInfo,
    GroupNotification,
    Message,
} = require('../../src/structures');
const ChatFactory = require('../../src/factories/ChatFactory');
const ContactFactory = require('../../src/factories/ContactFactory');

const USER = '123456789@c.us';
const GROUP = '120363000000000000@g.us';
const MESSAGE = 'false_123456789@c.us_ABC';

const forEachShape = (check) => {
    for (const key of ['_serialized', '$1']) {
        check((serialized) => ({ [key]: serialized }), key);
    }
};

const messageId = (wid) => ({ ...wid(MESSAGE), id: 'ABC' });

describe('WhatsApp ids sent as _serialized or $1', function () {
    it('are readable on chats', function () {
        forEachShape((wid, shape) => {
            for (const type of [{}, { isGroup: true }, { isChannel: true }]) {
                const chat = ChatFactory.create(null, {
                    ...type,
                    id: wid(GROUP),
                });
                expect(chat.id._serialized, shape).to.equal(GROUP);
            }
        });
    });

    it('are readable on contacts', function () {
        forEachShape((wid, shape) => {
            for (const isBusiness of [false, true]) {
                const contact = ContactFactory.create(null, {
                    isBusiness,
                    id: wid(USER),
                });
                expect(contact.id._serialized, shape).to.equal(USER);
            }
        });
    });

    it('are readable on the logged in user', function () {
        forEachShape((wid, shape) => {
            const info = new ClientInfo(null, { wid: wid(USER) });
            expect(info.wid._serialized, shape).to.equal(USER);
        });
    });

    it('are readable on the last message of a chat or channel', function () {
        forEachShape((wid, shape) => {
            for (const isChannel of [false, true]) {
                const { lastMessage } = ChatFactory.create(null, {
                    isChannel,
                    id: wid(GROUP),
                    lastMessage: { id: messageId(wid) },
                });
                expect(lastMessage.id._serialized, shape).to.equal(MESSAGE);
            }
        });
    });

    it('become strings on messages', function () {
        forEachShape((wid, shape) => {
            const message = new Message(null, {
                id: messageId(wid),
                from: wid(GROUP),
                to: wid(USER),
                author: wid(USER),
            });
            expect(message, shape).to.include({
                from: GROUP,
                to: USER,
                author: USER,
            });
        });
    });

    it('become strings on group invites', function () {
        forEachShape((wid, shape) => {
            const { inviteV4 } = new Message(null, {
                type: 'groups_v4_invite',
                id: messageId(wid),
                from: wid(USER),
                to: wid(GROUP),
            });
            expect(inviteV4, shape).to.include({ fromId: USER, toId: GROUP });
        });
    });

    it('become strings on group notifications', function () {
        forEachShape((wid, shape) => {
            const notification = new GroupNotification(null, {
                id: { ...messageId(wid), remote: wid(GROUP) },
                author: wid(USER),
            });
            expect(notification, shape).to.include({
                chatId: GROUP,
                author: USER,
            });
        });
    });

    it('keep _serialized when both are sent', function () {
        const id = { _serialized: USER, $1: 'other' };
        expect(Base._normalizeId(id)._serialized).to.equal(USER);
    });

    it('are not modified in place', function () {
        const id = Object.freeze({ $1: USER });
        expect(Base._normalizeId(id)).to.deep.equal({
            $1: USER,
            _serialized: USER,
        });
    });
});
