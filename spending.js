const emptySpending = () => ({currency:"INR", limit:0, expenses:[]});
const validMinorAmount = value => Number.isSafeInteger(value) && value >= 0 && value <= 99999999900;
function cleanSpending(value) {
  const result = emptySpending();
  if (!value) return result;
  if (["INR","USD","EUR","GBP"].includes(value.currency)) result.currency = value.currency;
  if (validMinorAmount(value.limit)) result.limit = value.limit;
  result.expenses = (Array.isArray(value.expenses) ? value.expenses : [])
    .filter(e => typeof e?.label === "string" && e.label.trim() && validMinorAmount(e.amount) && e.amount > 0)
    .map(e => ({id:uid(), label:e.label.trim(), amount:e.amount}));
  return result;
}
function spendingReport(book) {
  const format = minor => new Intl.NumberFormat(undefined,{style:"currency",currency:book.currency}).format(minor / 100);
  const total = book.expenses.reduce((sum,e) => sum + e.amount,0);
  const summary = [format(total) + " spent"];
  if (book.limit) {
    summary.push("Budget " + format(book.limit));
    const remaining = book.limit - total;
    summary.push(format(Math.abs(remaining)) + (remaining < 0 ? " over budget" : " remaining"));
  }
  return {total:format(total), summary:summary.join(" · "), rows:book.expenses.map(e => [e.label,format(e.amount)])};
}
function renderOverview() {
  const book = state.spending;
  const report = spendingReport(book);
  const items = state.categories.flatMap(c => c.items);
  const progress = entries => entries.filter(e => e.done).length + " / " + entries.length;
  const stats = [["Stops",state.journey.length],["Items packed",progress(items)],["Activities done",progress(state.activities)],["Spent",report.total]];
  $("#tripStats").innerHTML = stats.map(([label,value]) => `<div class="stat"><small>${label}</small><strong>${esc(value)}</strong></div>`).join("");
  $("#editBudget").textContent = book.limit ? "Edit budget" : "Set budget";
  $("#spendingSummary").textContent = report.summary;
  $("#expenseList").innerHTML = book.expenses.map((e,i) => `<div class="row between expense-item" data-expense="${e.id}">
    <div><strong>${esc(e.label)}</strong> · ${esc(report.rows[i][1])}</div>
    <div class="row"><button class="btn" data-money="edit">Edit</button><button class="btn" data-money="delete">Delete</button></div></div>`).join("");
}
function initSpending() {
  const form = $("#moneyForm"), dialog = $("#moneyDialog"), status = $("#moneyStatus");
  let editing, isBudget, original;
  function open(budget, expense) {
    isBudget = budget;
    editing = expense;
    original = state.spending;
    form.reset();
    $("#moneyHeading").textContent = budget ? "Trip budget" : expense ? "Edit expense" : "Add expense";
    $("#expenseLabel").hidden = budget;
    form.elements.label.required = !budget;
    form.elements.label.value = expense?.label || "";
    form.elements.amount.min = budget ? "0" : "0.01";
    const minor = budget ? original.limit : expense?.amount;
    form.elements.amount.value = minor ? (minor / 100).toFixed(2) : "";
    form.elements.currency.value = original.currency;
    form.elements.currency.disabled = original.expenses.length > 0 || (!budget && original.limit > 0);
    status.textContent = budget ? "Enter zero to clear the budget." : "";
    dialog.showModal();
  }
  function commit(spending) {
    const next = {...state,spending};
    if (!save(next)) return false;
    state = next;
    renderOverview();
    return true;
  }
  $("#moneyCancel").onclick = () => dialog.close();
  $("#editBudget").onclick = () => open(true);
  $("#addExpense").onclick = () => open(false);
  form.onsubmit = e => {
    e.preventDefault();
    if (state.spending !== original) { status.textContent = "Spending changed in another tab. Reopen this form."; return; }
    const amount = Math.round(Number(form.elements.amount.value) * 100);
    const label = form.elements.label.value.trim();
    if (!validMinorAmount(amount) || (!isBudget && (!amount || !label))) { status.textContent = "Enter a name and a valid amount."; return; }
    const next = {...original,currency:form.elements.currency.value};
    if (isBudget) next.limit = amount;
    else {
      const item = {id:editing?.id || uid(),label,amount};
      next.expenses = editing ? original.expenses.map(e => e === editing ? item : e) : [...original.expenses,item];
    }
    if (commit(next)) dialog.close();
    else status.textContent = "Could not save. Check browser storage and retry.";
  };
  $("#expenseList").onclick = async e => {
    const button = e.target.closest("[data-money]");
    if (!button) return;
    const item = state.spending.expenses.find(x => x.id === button.closest("[data-expense]").dataset.expense);
    if (!item) return;
    if (button.dataset.money === "edit") return open(false,item);
    if (await ask("Delete expense?", [], "Delete", item.label)) {
      commit({...state.spending,expenses:state.spending.expenses.filter(x => x !== item)});
    }
  };
}
