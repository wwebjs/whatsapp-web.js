const { expect } = require('chai');
const Poll = require('../../src/structures/Poll');

// Offline tests: they only build Poll objects and need no WhatsApp session.
describe('Poll', function () {
    describe('hideVoterNames option', function () {
        it('defaults to false', function () {
            const poll = new Poll('Cats or Dogs?', ['Cats', 'Dogs']);
            expect(poll.options.hideVoterNames).to.equal(false);
        });

        it('is true only when set to true', function () {
            const poll = new Poll('Cats or Dogs?', ['Cats', 'Dogs'], {
                hideVoterNames: true,
            });
            expect(poll.options.hideVoterNames).to.equal(true);
        });

        it('ignores truthy values that are not true', function () {
            const poll = new Poll('Cats or Dogs?', ['Cats', 'Dogs'], {
                hideVoterNames: 'yes',
            });
            expect(poll.options.hideVoterNames).to.equal(false);
        });

        it('does not change allowMultipleAnswers', function () {
            const poll = new Poll('Cats or Dogs?', ['Cats', 'Dogs'], {
                hideVoterNames: true,
                allowMultipleAnswers: true,
            });
            expect(poll.options.allowMultipleAnswers).to.equal(true);
        });
    });
});
