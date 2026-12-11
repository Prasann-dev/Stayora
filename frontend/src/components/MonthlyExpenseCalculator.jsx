import { useEffect, useState } from 'react';
import {
  calculateMonthlyBudget,
  formatInr,
  getFoodStatus,
} from '../utils/formatters.js';
import './MonthlyExpenseCalculator.css';

function buildInitialExpenses(pg) {
  return {
    rent: typeof pg?.monthlyRent === 'number' ? String(pg.monthlyRent) : '0',
    deposit: typeof pg?.securityDeposit === 'number' ? String(pg.securityDeposit) : '0',
    food: '0',
    electricity: '0',
    laundry: '0',
    transport: '0',
    other: '0',
  };
}

export default function MonthlyExpenseCalculator({ pg }) {
  const [values, setValues] = useState(() => buildInitialExpenses(pg));

  useEffect(() => {
    setValues(buildInitialExpenses(pg));
  }, [pg?._id, pg?.monthlyRent, pg?.securityDeposit]);

  const mealsIncluded = getFoodStatus(pg?.amenities) === 'Included';
  const summary = calculateMonthlyBudget(values);

  const fields = [
    { key: 'rent', id: 'calc-rent', label: 'PG rent (₹ / month)' },
    { key: 'deposit', id: 'calc-deposit', label: 'Security deposit (one-time ₹)' },
    {
      key: 'food',
      id: 'calc-food',
      label: mealsIncluded ? 'Food & meals (₹ · included in PG)' : 'Food & tiffin (₹ / month)',
    },
    { key: 'electricity', id: 'calc-electricity', label: 'Electricity (₹ / month)' },
    { key: 'laundry', id: 'calc-laundry', label: 'Laundry (₹ / month)' },
    { key: 'transport', id: 'calc-transport', label: 'Transport / commute (₹ / month)' },
    { key: 'other', id: 'calc-other', label: 'Other charges (₹ / month)' },
  ];

  function handleChange(key, rawValue) {
    setValues((prev) => ({ ...prev, [key]: rawValue }));
  }

  return (
    <section className="detail-card expense-calc-card" aria-label="Monthly expense calculator">
      <div className="expense-calc-head">
        <div>
          <h2>Monthly expense calculator</h2>
          <p className="expense-calc-subtitle">
            {pg?.name
              ? `Estimate your total monthly spend, upfront deposit, and annual stay budget for ${pg.name}.`
              : 'Enter PG rent, deposit, food, and utilities to estimate your monthly and annual stay budget.'}
          </p>
        </div>
        <button
          type="button"
          className="expense-calc-reset"
          onClick={() => setValues(buildInitialExpenses(pg))}
        >
          {pg?.name ? 'Reset to PG defaults' : 'Clear amounts'}
        </button>
      </div>

      <div className="expense-calc-grid">
        {fields.map((field) => (
          <label key={field.key} className="expense-calc-field" htmlFor={field.id}>
            <span>{field.label}</span>
            <input
              id={field.id}
              type="number"
              min="0"
              step="100"
              inputMode="numeric"
              value={values[field.key]}
              onChange={(e) => handleChange(field.key, e.target.value)}
            />
          </label>
        ))}
      </div>

      <div className="expense-calc-results" role="region" aria-live="polite" aria-label="Calculated budget totals">
        <div className="expense-result-box is-primary">
          <span className="expense-result-label">Total Monthly Expenses</span>
          <strong className="expense-result-value" data-testid="calc-monthly-total">
            {formatInr(summary.monthlyTotal)}
          </strong>
          <span className="expense-result-note">Rent + food + utilities + transport + other</span>
        </div>

        <div className="expense-result-box">
          <span className="expense-result-label">One-Time Security Deposit</span>
          <strong className="expense-result-value" data-testid="calc-deposit-total">
            {formatInr(summary.securityDeposit)}
          </strong>
          <span className="expense-result-note">Payable once at move-in</span>
        </div>

        <div className="expense-result-box is-mint">
          <span className="expense-result-label">Estimated Annual Cost</span>
          <strong className="expense-result-value" data-testid="calc-annual-total">
            {formatInr(summary.annualCost)}
          </strong>
          <span className="expense-result-note">12 months recurring ({formatInr(summary.annualCost + summary.securityDeposit)} with deposit)</span>
        </div>
      </div>
    </section>
  );
}
