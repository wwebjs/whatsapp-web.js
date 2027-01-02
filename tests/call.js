const { expect } = require('chai');
const sinon = require('sinon');

const Client = require('../src/Client');
const Call = require('../src/structures/Call');
const { LoadUtils } = require('../src/util/Injected/Utils');

describe('Call control', function () {
    let modules, voip, stack;

    beforeEach(function () {
        voip = {
            startWAWebVoipCall: sinon.stub().resolves(),
            startWAWebVoipGroupCallFromChat: sinon.stub().resolves(),
        };
        stack = { type: 'web', endCall: sinon.stub().resolves() };
        modules = {
            WAWebVoipStartCall: voip,
            WAWebCallCollection: { activeCall: null },
            WAWebVoipStackInterface: {
                getVoipStackInterface: async () => stack,
            },
            WAWebVoipSignalingEnums: { EndCallReason: { Self: 'self' } },
        };
        global.window = { require: (name) => modules[name] };
        LoadUtils();
    });

    afterEach(function () {
        delete global.window;
    });

    // Runs page functions in Node against the fake window
    const fakeClient = () => ({
        pupPage: { evaluate: async (fn, ...args) => fn(...args) },
    });
    const start = (...args) =>
        Client.prototype.startCall.call(fakeClient(), ...args);
    const getActive = () => Client.prototype.getActiveCall.call(fakeClient());

    it('starts a 1:1 voice call by default', async function () {
        const id = {};
        window.WWebJS.getChat = async () => ({
            id: { isGroup: () => false },
            contact: { id },
        });
        await start('1@c.us');
        const [calledId, isVideo] = voip.startWAWebVoipCall.firstCall.args;
        expect(calledId).to.equal(id);
        expect(isVideo).to.equal(false);
    });

    it('starts a group video call', async function () {
        const chat = { id: { isGroup: () => true } };
        window.WWebJS.getChat = async () => chat;
        await start('1@g.us', { isVideo: true });
        sinon.assert.calledOnceWithExactly(
            voip.startWAWebVoipGroupCallFromChat,
            chat,
            true,
            25,
            5,
        );
    });

    it('rejects an unknown chat', async function () {
        window.WWebJS.getChat = async () => null;
        const error = await start('x@c.us').catch((e) => e);
        expect(error.message).to.equal('Chat not found: x@c.us');
    });

    it('returns null without an active call', async function () {
        expect(await getActive()).to.equal(null);
    });

    it('returns the active call as a Call', async function () {
        modules.WAWebCallCollection.activeCall = {
            id: 'a',
            peerJid: { $1: '1@c.us' },
            outgoing: true,
        };
        const call = await getActive();
        expect(call).to.be.instanceOf(Call);
        expect(call).to.include({ id: 'a', from: '1@c.us', fromMe: true });
    });

    it('ends only the matching active call', async function () {
        modules.WAWebCallCollection.activeCall = { id: 'a' };
        const client = fakeClient();
        expect(await new Call(client, { id: 'b' }).end()).to.equal(false);
        sinon.assert.notCalled(stack.endCall);
        expect(await new Call(client, { id: 'a' }).end()).to.equal(true);
        sinon.assert.calledOnceWithExactly(stack.endCall, 'self', true);
    });

    it('returns false when the stack is not web', async function () {
        modules.WAWebCallCollection.activeCall = { id: 'a' };
        stack.type = 'native';
        expect(await new Call(fakeClient(), { id: 'a' }).end()).to.equal(false);
    });
});
