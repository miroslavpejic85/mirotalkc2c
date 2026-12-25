'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const utilsSource = fs.readFileSync(path.join(__dirname, '../frontend/js/utils.js'), 'utf8');

function extractFunction(name) {
    const start = utilsSource.indexOf(`function ${name}(`);
    const end = utilsSource.indexOf('\n}', start) + 2;
    return utilsSource.slice(start, end);
}

describe('session and recording time', () => {
    let context, intervals, now;

    beforeEach(() => {
        intervals = [];
        now = 5000;
        context = vm.createContext({
            sessionTimer: null,
            sessionTime: { textContent: '' },
            callStatus: { hidden: true },
            performance: { now: () => now },
            setInterval: (fn) => intervals.push(fn),
        });
        ['startSessionTime', 'startElapsedTimer', 'secondsToHms'].forEach((name) => {
            vm.runInContext(extractFunction(name), context);
        });
    });

    it('formats durations as HH:MM:SS', () => {
        assert.equal(context.secondsToHms(0), '00:00:00');
        assert.equal(context.secondsToHms(59.9), '00:00:59');
        assert.equal(context.secondsToHms(3661), '01:01:01');
        assert.equal(context.secondsToHms(360000), '100:00:00');
    });

    it('shows the session time and catches up after throttled ticks', () => {
        context.startSessionTime();
        assert.equal(context.callStatus.hidden, false);
        assert.equal(context.sessionTime.textContent, '00:00:00');
        now += 65000;
        intervals[0]();
        assert.equal(context.sessionTime.textContent, '00:01:05');
    });

    it('keeps a single timer when a peer rejoins', () => {
        context.startSessionTime();
        now += 10000;
        context.startSessionTime();
        assert.equal(intervals.length, 1);
        intervals[0]();
        assert.equal(context.sessionTime.textContent, '00:00:10');
    });
});
