const { expect } = require('chai');
const Poll = require('../../src/structures/Poll');

// Offline tests: they only build Poll objects and need no WhatsApp session.
describe('Poll', function () {
    describe('endTime option', function () {
        it('is undefined when omitted, so the poll never closes', function () {
            const poll = new Poll('Lunch?', ['Pizza', 'Salad']);
            expect(poll.options.endTime).to.equal(undefined);
        });

        it('accepts a millisecond timestamp in the future', function () {
            const endTime = Date.now() + 60 * 60 * 1000;
            const poll = new Poll('Lunch?', ['Pizza', 'Salad'], { endTime });
            expect(poll.options.endTime).to.equal(endTime);
        });

        it('accepts a Date in the future and stores milliseconds', function () {
            const date = new Date(Date.now() + 60 * 60 * 1000);
            const poll = new Poll('Lunch?', ['Pizza', 'Salad'], {
                endTime: date,
            });
            expect(poll.options.endTime).to.equal(date.getTime());
        });

        it('rejects a time in the past', function () {
            expect(
                () =>
                    new Poll('Lunch?', ['Pizza', 'Salad'], {
                        endTime: Date.now() - 1000,
                    }),
            ).to.throw(RangeError);
        });

        it('rejects a non-numeric value', function () {
            expect(
                () =>
                    new Poll('Lunch?', ['Pizza', 'Salad'], {
                        endTime: 'tomorrow',
                    }),
            ).to.throw(RangeError);
        });
    });
});
