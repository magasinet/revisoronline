import test from 'node:test';
import assert from 'node:assert/strict';
import {estimate} from '../assets/js/lonekostnad.mjs';
const run = (input = {}) => estimate({salary: 30000, year: 2026, month: 1, birthYear: 1990,
                                     pensionPercent: 0, extras: 0, ...input});
test('standard rate, same salary for twelve months, no extra holiday salary', () => {
  const {monthly,annual}=run();
  assert.equal(monthly.fee,942600);
  assert.equal(annual.total,47311200);
});
test('temporary period starts in April 2026 and ends after September 2027', () => {
  const a=run({birthYear:2005});
  const b=run({birthYear:2005,year:2027});
  assert.equal(a.months[2].fee,942600);
  assert.equal(a.months[3].fee,677350);
  assert.equal(b.months[8].fee,677350);
  assert.equal(b.months[9].fee,942600);
  assert.equal(a.annual.fee,3*942600+9*677350);
  assert.equal(b.annual.fee,3*942600+9*677350);
});
test('cap including amounts below, exactly on, and above it', () => {
  const fee=salary=>run({birthYear:2005,month:4,salary}).monthly.fee;
  assert.equal(fee(24999),520229);
  assert.equal(fee(25000),520250);
  assert.equal(fee(25001),520281);
});
test('birth-year boundaries differ by payment year', () => {
  const fee=(year,birthYear)=>run({year,birthYear,month:4}).monthly.fee;
  for(const [year,youngBirth,oldBirth] of [[2026,2007,2003],[2027,2008,2004]]) {
    assert.equal(fee(year,oldBirth-1),942600);
    assert.equal(fee(year,oldBirth),677350);
    assert.equal(fee(year,youngBirth),677350);
    assert.equal(fee(year,youngBirth+1),942600);
  }
  assert.equal(fee(2026,1959),942600);
  assert.equal(fee(2026,1958),306300);
  assert.equal(fee(2027,1959),306300);
  assert.equal(fee(2027,1960),942600);
  assert.equal(fee(2027,1938),306300);
  assert.equal(fee(2027,1937),0);
});
test('pension tax and fixed extras are independent from payroll contributions', () => {
  const {monthly}=run({pensionPercent:4.5,extras:250.01});
  assert.equal(monthly.pension,135000);
  assert.equal(monthly.pensionTax,32751);
  assert.equal(monthly.extras,25001);
  assert.equal(monthly.fee,942600);
  assert.equal(monthly.total,4135352);
});
test('invalid input rejected and zero allowed', () => {
  for (const data of [{salary:-1},{salary:NaN},{month:13},{year:2028},{birthYear:2027},{pensionPercent:101}]) {
    assert.throws(()=>run(data),RangeError);
  }
  assert.equal(run({salary:0}).annual.total,0);
});
