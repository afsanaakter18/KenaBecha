import test from "node:test";
import assert from "node:assert/strict";

function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function applyReturnDueAdjustment(sale, returnAmount) {
  const currentDue = roundCurrency(sale.due_amount);
  const dueAdjusted = roundCurrency(Math.min(currentDue, returnAmount));
  const newDue = roundCurrency(Math.max(0, currentDue - dueAdjusted));
  const newStatus = newDue === 0 ? "paid" : Number(sale.amount_paid) > 0 ? "partial" : "pending";
  return { ...sale, due_amount: newDue, status: newStatus, due_adjusted: dueAdjusted };
}

function applyDuePayment(sale, paymentAmount) {
  const currentPaid = roundCurrency(sale.amount_paid);
  const currentDue = roundCurrency(sale.due_amount);
  if (paymentAmount <= 0) throw new Error("Amount must be > 0");
  if (paymentAmount > currentDue) throw new Error("Overpayment rejected");
  const newAmountPaid = roundCurrency(currentPaid + paymentAmount);
  const newDueAmount = roundCurrency(Math.max(0, currentDue - paymentAmount));
  const newStatus = newDueAmount === 0 ? "paid" : "partial";
  return { ...sale, amount_paid: newAmountPaid, due_amount: newDueAmount, status: newStatus };
}

test("Due payment regression: 700 due -> 200 return adjustment -> 100 payment = 400 due", () => {
  const originalSale = {
    total_amount: 700,
    amount_paid: 0,
    due_amount: 700,
    status: "pending",
  };

  const afterReturn = applyReturnDueAdjustment(originalSale, 200);
  assert.equal(afterReturn.due_amount, 500);
  assert.equal(afterReturn.due_adjusted, 200);
  assert.equal(afterReturn.status, "pending");

  const afterPayment = applyDuePayment(afterReturn, 100);
  assert.equal(afterPayment.amount_paid, 100);
  assert.equal(afterPayment.due_amount, 400);
  assert.equal(afterPayment.status, "partial");

  const afterFinalPayment = applyDuePayment(afterPayment, 400);
  assert.equal(afterFinalPayment.amount_paid, 500);
  assert.equal(afterFinalPayment.due_amount, 0);
  assert.equal(afterFinalPayment.status, "paid");
});

test("Overpayment after return adjustment is rejected", () => {
  const afterReturn = applyReturnDueAdjustment(
    { total_amount: 700, amount_paid: 0, due_amount: 700, status: "pending" },
    200
  );
  assert.throws(() => applyDuePayment(afterReturn, 501), /Overpayment rejected/);
});
