'use strict';

/**
 * Poll send options
 * @typedef {Object} PollSendOptions
 * @property {boolean} [allowMultipleAnswers=false] If false it is a single choice poll, otherwise it is a multiple choice poll (false by default)
 * @property {Date|number} [endTime] When the poll closes: a Date or a millisecond timestamp in the future. Votes cast after it are rejected by WhatsApp. The poll never closes if omitted
 * @property {?Array<number>} messageSecret The custom message secret, can be used as a poll ID. NOTE: it has to be a unique vector with a length of 32
 */

/** Represents a Poll on WhatsApp */
class Poll {
    /**
     * @param {string} pollName
     * @param {Array<string>} pollOptions
     * @param {PollSendOptions} options
     */
    constructor(pollName, pollOptions, options = {}) {
        /**
         * The name of the poll
         * @type {string}
         */
        this.pollName = pollName.trim();

        /**
         * The array of poll options
         * @type {Array.<{name: string, localId: number}>}
         */
        this.pollOptions = pollOptions.map((option, index) => ({
            name: option.trim(),
            localId: index,
        }));

        /**
         * The send options for the poll
         * @type {PollSendOptions}
         */
        this.options = {
            allowMultipleAnswers: options.allowMultipleAnswers === true,
            endTime: Poll._toEndTimeMs(options.endTime),
            messageSecret: options.messageSecret,
        };
    }
}

/**
 * @param {Date|number|undefined} value
 * @returns {number|undefined} milliseconds since epoch, or undefined if no end time was given
 */
Poll._toEndTimeMs = (value) => {
    if (value === undefined || value === null) return undefined;
    const ms = value instanceof Date ? value.getTime() : value;
    if (!Number.isFinite(ms) || ms <= Date.now()) {
        throw new RangeError(
            'Poll endTime must be a Date or a millisecond timestamp in the future',
        );
    }
    return ms;
};

module.exports = Poll;
