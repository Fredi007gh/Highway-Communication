import test from 'node:test';
import assert from 'node:assert/strict';
import {deliveryBlockReason} from '../lib/delivery-policy.mjs';
import {sameDraft} from '../lib/save-record.mjs';
test('existing Martin-only records retain working handoff',()=>{
 assert.equal(deliveryBlockReason(undefined),null);
 assert.equal(deliveryBlockReason({recipient:'martin'}),null);
});
test('Pia cannot silently fall back to Martin; calendar cannot silently be ignored',()=>{
 assert.ok(deliveryBlockReason({recipient:'pia-test'}));
 assert.ok(deliveryBlockReason({recipient:'martin',appointment:{date:'2026-11-10',time:'10:00',durationMinutes:15}}));
 for(const recipient of ['other','',null])assert.ok(deliveryBlockReason({recipient}));
 assert.ok(deliveryBlockReason(null));
});
test('lost-response recovery rejects changed recipient or appointment',()=>{
 const expected={id:'test',revision:1,deliveryDraft:{recipient:'pia-test',appointment:{date:'2026-11-10',time:'10:00',durationMinutes:15}}};
 assert.equal(sameDraft(expected,{...expected,revision:2}),true);
 assert.equal(sameDraft(expected,{...expected,revision:2,deliveryDraft:{recipient:'martin'}}),false);
 assert.equal(sameDraft(expected,{...expected,revision:2,deliveryDraft:{...expected.deliveryDraft,appointment:{...expected.deliveryDraft.appointment,time:'11:00'}}}),false);
});
