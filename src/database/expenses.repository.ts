import { randomUUID } from "expo-crypto";
import { getDatabase } from "./database";
import { enqueueSync } from "./sync-queue.repository";
import type { Expense, ExpenseInput } from "@/types/domain";

type ExpenseRow = {
  id: string;
  shop_id: string;
  category: string;
  description: string;
  amount: number;
  expense_date: string;
  sync_status: "pending" | "synced";
  created_at: string;
  updated_at: string;
};

const mapExpense = (row: ExpenseRow): Expense => ({
  id: row.id,
  shopId: row.shop_id,
  category: row.category,
  description: row.description,
  amount: row.amount,
  expenseDate: row.expense_date,
  syncStatus: row.sync_status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

function validate(input: ExpenseInput): void {
  if (!input.category.trim()) throw new Error("Expense category is required.");
  if (!input.description.trim())
    throw new Error("Expense description is required.");
  if (!Number.isFinite(input.amount) || input.amount <= 0)
    throw new Error("Expense amount must be greater than zero.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate))
    throw new Error("Expense date must use YYYY-MM-DD format.");
}

async function enqueueExpense(
  db: Awaited<ReturnType<typeof getDatabase>>,
  expense: Expense,
  now: string,
): Promise<void> {
  await enqueueSync(
    db,
    {
      id: randomUUID(),
      shop_id: expense.shopId,
      entity_type: "expenses",
      entity_id: expense.id,
      operation: "upsert",
      payload_json: JSON.stringify(expense),
    },
    now,
  );
}

export async function listExpenses(
  shopId: string,
  from?: string,
  to?: string,
): Promise<Expense[]> {
  const db = await getDatabase();
  const clauses = ["shop_id = ?"];
  const params: (string | number)[] = [shopId];
  if (from) {
    clauses.push("expense_date >= ?");
    params.push(from);
  }
  if (to) {
    clauses.push("expense_date < ?");
    params.push(to);
  }
  const rows = await db.getAllAsync<ExpenseRow>(
    `SELECT * FROM expenses WHERE ${clauses.join(" AND ")} ORDER BY expense_date DESC, created_at DESC`,
    params,
  );
  return rows.map(mapExpense);
}

export async function createExpense(
  shopId: string,
  input: ExpenseInput,
): Promise<Expense> {
  validate(input);
  const db = await getDatabase();
  const now = new Date().toISOString();
  const expense: Expense = {
    id: randomUUID(),
    shopId,
    category: input.category.trim(),
    description: input.description.trim(),
    amount: Math.round((input.amount + Number.EPSILON) * 100) / 100,
    expenseDate: input.expenseDate,
    syncStatus: "pending",
    createdAt: now,
    updatedAt: now,
  };
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO expenses (id, shop_id, category, description, amount, expense_date, sync_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      expense.id,
      shopId,
      expense.category,
      expense.description,
      expense.amount,
      expense.expenseDate,
      now,
      now,
    );
    await enqueueExpense(db, expense, now);
  });
  return expense;
}

export async function updateExpense(
  shopId: string,
  id: string,
  input: ExpenseInput,
): Promise<Expense> {
  validate(input);
  const db = await getDatabase();
  const existing = await db.getFirstAsync<ExpenseRow>(
    "SELECT * FROM expenses WHERE id = ? AND shop_id = ?",
    id,
    shopId,
  );
  if (!existing) throw new Error("Expense not found.");
  const now = new Date().toISOString();
  const expense: Expense = {
    ...mapExpense(existing),
    category: input.category.trim(),
    description: input.description.trim(),
    amount: Math.round((input.amount + Number.EPSILON) * 100) / 100,
    expenseDate: input.expenseDate,
    syncStatus: "pending",
    updatedAt: now,
  };
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE expenses SET category = ?, description = ?, amount = ?, expense_date = ?, sync_status = 'pending', updated_at = ? WHERE id = ? AND shop_id = ?",
      expense.category,
      expense.description,
      expense.amount,
      expense.expenseDate,
      now,
      id,
      shopId,
    );
    await enqueueExpense(db, expense, now);
  });
  return expense;
}
