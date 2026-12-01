
// ==========================================
// SplitMate - Group Expense Splitter
// ==========================================

// DOM Elements
const memberForm = document.getElementById("member-form");
const memberNameInput = document.getElementById("member-name");
const membersList = document.getElementById("members-list");
const memberCount = document.getElementById("member-count");

const expenseForm = document.getElementById("expense-form");
const expenseDescription = document.getElementById("expense-description");
const expenseAmount = document.getElementById("expense-amount");
const paidBySelect = document.getElementById("paid-by");

const totalExpenses = document.getElementById("total-expenses");
const totalMembers = document.getElementById("total-members");
const totalTransactions = document.getElementById("total-transactions");

const balancesList = document.getElementById("balances-list");
const settlementsList = document.getElementById("settlements-list");
const expenseList = document.getElementById("expense-list");

const clearExpensesBtn = document.getElementById("clear-expenses-btn");

// Application State
let members = [];
let expenses = [];

let nextMemberId = 1;
let nextExpenseId = 1;

// Currency Formatter
const currencyFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
});

function formatCurrency(amountInPaise) {
    return currencyFormatter.format(amountInPaise / 100);
}

function createEmptyState(icon, title, description) {
    const container = document.createElement("div");
    container.className = "empty-state";

    const iconElement = document.createElement("span");
    iconElement.textContent = icon;

    const titleElement = document.createElement("p");
    titleElement.textContent = title;

    const descriptionElement = document.createElement("small");
    descriptionElement.textContent = description;

    container.append(iconElement, titleElement, descriptionElement);

    return container;
}

// ==========================================
// Add Member
// ==========================================

function addMember(name) {
    const cleanedName = name.trim();

    if (!cleanedName) {
        alert("Please enter a member name.");
        return;
    }

    const alreadyExists = members.some(
        member => member.name.toLowerCase() === cleanedName.toLowerCase()
    );

    if (alreadyExists) {
        alert("This member has already been added.");
        return;
    }

    const member = {
        id: nextMemberId++,
        name: cleanedName
    };

    members.push(member);

    memberNameInput.value = "";

    renderMembers();
    updateDashboard();
    renderBalances();
    renderSettlements();
}

function removeMember(memberId) {
    // Keep historical expense splits accurate.
    const hasExpenses = expenses.some(
        expense => expense.participants.includes(memberId)
    );

    if (hasExpenses) {
        alert(
            "This member is part of existing expenses. Clear the expense history before removing them."
        );
        return;
    }

    members = members.filter(member => member.id !== memberId);

    renderMembers();
    updateDashboard();
    renderBalances();
    renderSettlements();
}

function renderMembers() {
    membersList.innerHTML = "";
    paidBySelect.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Select member";

    paidBySelect.appendChild(defaultOption);

    if (members.length === 0) {
        membersList.appendChild(
            createEmptyState(
                "👥",
                "No members added yet.",
                "Add your first group member to get started."
            )
        );
    }

    members.forEach(member => {
        // Member list item
        const item = document.createElement("div");
        item.className = "member-item";

        const info = document.createElement("div");
        info.className = "member-info";

        const avatar = document.createElement("span");
        avatar.className = "member-avatar";
        avatar.textContent = member.name.charAt(0).toUpperCase();

        const name = document.createElement("span");
        name.className = "member-name";
        name.textContent = member.name;

        info.append(avatar, name);

        const removeButton = document.createElement("button");
        removeButton.className = "remove-member-btn";
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.title = `Remove ${member.name}`;

        removeButton.addEventListener("click", () => {
            removeMember(member.id);
        });

        item.append(info, removeButton);
        membersList.appendChild(item);

        // Payer dropdown option
        const option = document.createElement("option");
        option.value = member.id;
        option.textContent = member.name;

        paidBySelect.appendChild(option);
    });

    memberCount.textContent =
        `${members.length} ${members.length === 1 ? "Member" : "Members"}`;
}

// ==========================================
// Add Expense
// ==========================================

function addExpense(description, amount, paidById) {
    if (members.length < 2) {
        alert("Please add at least two members before adding expenses.");
        return;
    }

    const cleanedDescription = description.trim();
    const numericAmount = Number(amount);
    const amountInPaise = Math.round(numericAmount * 100);
    const payerId = Number(paidById);

    if (!cleanedDescription) {
        alert("Please enter an expense description.");
        return;
    }

    if (
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0 ||
        !Number.isSafeInteger(amountInPaise) ||
        amountInPaise <= 0
    ) {
        alert("Please enter a valid expense amount.");
        return;
    }

    const payerExists = members.some(member => member.id === payerId);

    if (!payerExists) {
        alert("Please select a valid member who paid.");
        return;
    }

    const participantIds = members.map(member => member.id);

    const expense = {
        id: nextExpenseId++,
        description: cleanedDescription,
        amount: amountInPaise,
        paidBy: payerId,
        participants: participantIds,
        date: new Date()
    };

    expenses.unshift(expense);

    expenseForm.reset();

    renderExpenses();
    renderBalances();
    renderSettlements();
    updateDashboard();
}

function deleteExpense(expenseId) {
    expenses = expenses.filter(
        expense => expense.id !== expenseId
    );

    renderExpenses();
    renderBalances();
    renderSettlements();
    updateDashboard();
}

// ==========================================
// Calculate Member Balances
// ==========================================

function calculateBalances() {
    const balances = new Map();

    members.forEach(member => {
        balances.set(member.id, 0);
    });

    expenses.forEach(expense => {
        const participants = expense.participants;

        if (participants.length === 0) return;

        // The payer receives credit for the full amount.
        if (balances.has(expense.paidBy)) {
            balances.set(
                expense.paidBy,
                balances.get(expense.paidBy) + expense.amount
            );
        }

        // Split the expense in whole paise to avoid rounding errors.
        const baseShare = Math.floor(
            expense.amount / participants.length
        );

        const remainder = expense.amount % participants.length;

        participants.forEach((participantId, index) => {
            if (!balances.has(participantId)) return;

            const share = baseShare + (index < remainder ? 1 : 0);

            balances.set(
                participantId,
                balances.get(participantId) - share
            );
        });
    });

    return balances;
}

// ==========================================
// Render Balances
// ==========================================

function renderBalances() {
    balancesList.innerHTML = "";

    if (members.length === 0) {
        balancesList.appendChild(
            createEmptyState(
                "💰",
                "No balances yet.",
                "Add members and expenses to see balances."
            )
        );
        return;
    }

    const balances = calculateBalances();

    members.forEach(member => {
        const balance = balances.get(member.id) || 0;

        const item = document.createElement("div");
        item.className = "balance-item";

        const person = document.createElement("div");
        person.className = "balance-person";

        const avatar = document.createElement("span");
        avatar.className = "member-avatar";
        avatar.textContent = member.name.charAt(0).toUpperCase();

        const name = document.createElement("span");
        name.textContent = member.name;

        person.append(avatar, name);

        const amount = document.createElement("span");
        amount.className = "balance-amount";

        if (balance > 0) {
            amount.classList.add("positive");
            amount.textContent = `Gets back ${formatCurrency(balance)}`;
        } else if (balance < 0) {
            amount.classList.add("negative");
            amount.textContent = `Owes ${formatCurrency(Math.abs(balance))}`;
        } else {
            amount.classList.add("neutral");
            amount.textContent = "Settled";
        }

        item.append(person, amount);
        balancesList.appendChild(item);
    });
}

// ==========================================
// Suggested Settlements
// ==========================================

function calculateSettlements() {
    const balances = calculateBalances();

    const creditors = [];
    const debtors = [];

    members.forEach(member => {
        const balance = balances.get(member.id) || 0;

        if (balance > 0) {
            creditors.push({
                id: member.id,
                name: member.name,
                amount: balance
            });
        } else if (balance < 0) {
            debtors.push({
                id: member.id,
                name: member.name,
                amount: Math.abs(balance)
            });
        }
    });

    const settlements = [];

    let creditorIndex = 0;
    let debtorIndex = 0;

    while (
        creditorIndex < creditors.length &&
        debtorIndex < debtors.length
    ) {
        const creditor = creditors[creditorIndex];
        const debtor = debtors[debtorIndex];

        const transferAmount = Math.min(
            creditor.amount,
            debtor.amount
        );

        if (transferAmount > 0) {
            settlements.push({
                from: debtor.name,
                to: creditor.name,
                amount: transferAmount
            });
        }

        creditor.amount -= transferAmount;
        debtor.amount -= transferAmount;

        if (creditor.amount === 0) {
            creditorIndex++;
        }

        if (debtor.amount === 0) {
            debtorIndex++;
        }
    }

    return settlements;
}

function renderSettlements() {
    settlementsList.innerHTML = "";

    const settlements = calculateSettlements();

    if (settlements.length === 0) {
        settlementsList.appendChild(
            createEmptyState(
                "🤝",
                "All settled up!",
                "Settlement suggestions will appear here."
            )
        );
        return;
    }

    settlements.forEach(settlement => {
        const item = document.createElement("div");
        item.className = "settlement-item";

        const details = document.createElement("div");
        details.className = "settlement-details";

        const debtor = document.createElement("strong");
        debtor.textContent = settlement.from;

        const creditor = document.createElement("strong");
        creditor.textContent = settlement.to;

        details.append(
            debtor,
            document.createTextNode(" pays "),
            creditor
        );

        const amount = document.createElement("span");
        amount.className = "settlement-amount";
        amount.textContent = formatCurrency(settlement.amount);

        item.append(details, amount);
        settlementsList.appendChild(item);
    });
}

// ==========================================
// Render Expense History
// ==========================================

function renderExpenses() {
    expenseList.innerHTML = "";

    if (expenses.length === 0) {
        expenseList.appendChild(
            createEmptyState(
                "🧾",
                "No expenses recorded.",
                "Your added expenses will appear here."
            )
        );
        return;
    }

    expenses.forEach(expense => {
        const payer = members.find(
            member => member.id === expense.paidBy
        );

        const item = document.createElement("div");
        item.className = "expense-item";

        const info = document.createElement("div");
        info.className = "expense-info";

        const icon = document.createElement("span");
        icon.className = "expense-icon";
        icon.textContent = "₹";

        const details = document.createElement("div");

        const description = document.createElement("p");
        description.className = "expense-description";
        description.textContent = expense.description;

        const meta = document.createElement("p");
        meta.className = "expense-meta";

        const payerName = payer ? payer.name : "Unknown member";

        meta.textContent =
            `Paid by ${payerName} · ${expense.date.toLocaleString("en-IN")}`;

        details.append(description, meta);
        info.append(icon, details);

        const right = document.createElement("div");
        right.className = "expense-right";

        const amount = document.createElement("span");
        amount.className = "expense-amount";
        amount.textContent = formatCurrency(expense.amount);

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-expense-btn";
        deleteButton.type = "button";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete expense";

        deleteButton.addEventListener("click", () => {
            deleteExpense(expense.id);
        });

        right.append(amount, deleteButton);
        item.append(info, right);

        expenseList.appendChild(item);
    });
}

// ==========================================
// Dashboard Summary
// ==========================================

function updateDashboard() {
    const total = expenses.reduce(
        (sum, expense) => sum + expense.amount,
        0
    );

    totalExpenses.textContent = formatCurrency(total);
    totalMembers.textContent = members.length;
    totalTransactions.textContent = expenses.length;

    clearExpensesBtn.disabled = expenses.length === 0;
}

// ==========================================
// Clear Expense History
// ==========================================

function clearExpenses() {
    if (expenses.length === 0) return;

    const confirmed = confirm(
        "Are you sure you want to clear all expense history?"
    );

    if (!confirmed) return;

    expenses = [];

    renderExpenses();
    renderBalances();
    renderSettlements();
    updateDashboard();
}

// ==========================================
// Event Listeners
// ==========================================

memberForm.addEventListener("submit", event => {
    event.preventDefault();

    addMember(memberNameInput.value);
});

expenseForm.addEventListener("submit", event => {
    event.preventDefault();

    addExpense(
        expenseDescription.value,
        expenseAmount.value,
        paidBySelect.value
    );
});

clearExpensesBtn.addEventListener("click", clearExpenses);

// ==========================================
// Initial Setup
// ==========================================

function initializeApp() {
    renderMembers();
    renderExpenses();
    renderBalances();
    renderSettlements();
    updateDashboard();
}

initializeApp();
