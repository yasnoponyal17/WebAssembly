/**
 * app.js - Custom JavaScript for Budget Planner WebAssembly Application
 */

document.addEventListener('DOMContentLoaded', function () {
    // Получение ссылок на DOM элементы
    const expenseForm = document.getElementById('expenseForm');
    const expenseDate = document.getElementById('expenseDate');
    const expenseCategory = document.getElementById('expenseCategory');
    const expenseAmount = document.getElementById('expenseAmount');
    const expenseDescription = document.getElementById('expenseDescription');
    const clearAllBtn = document.getElementById('clearAllBtn');
    const expenseTableBody = document.getElementById('expenseTableBody');
    const noExpensesRow = document.getElementById('noExpensesRow');
    const totalExpensesElement = document.getElementById('totalExpenses');
    const categoryTotalsElement = document.getElementById('categoryTotals');
    const noCategoriesMessage = document.getElementById('noCategoriesMessage');
    const messageArea = document.getElementById('messageArea');

    // Элементы лимита бюджета
    const budgetLimitInput = document.getElementById('budgetLimitInput');
    const budgetStatus = document.getElementById('budgetStatus');

    // Установка сегодняшней даты по умолчанию
    const today = new Date();
    const formattedDate = today.toISOString().substr(0, 10);
    expenseDate.value = formattedDate;

    function showMessage(message, type) {
        messageArea.textContent = message;
        messageArea.className = type === 'error' ? 'error-message' : 'success-message';
        messageArea.classList.remove('hidden');

        setTimeout(function () {
            messageArea.classList.add('hidden');
        }, 3000);
    }

    function formatCurrency(amount) {
        return '$' + amount.toFixed(2);
    }

    function handleAddExpense(event) {
        event.preventDefault();

        const date = expenseDate.value;
        const category = expenseCategory.value;
        const amountStr = expenseAmount.value;
        const description = expenseDescription.value;

        if (!date || !category || !amountStr || !description) {
            showMessage('Please fill in all fields', 'error');
            return;
        }

        const amount = parseFloat(amountStr);

        if (isNaN(amount) || amount <= 0) {
            showMessage('Please enter a valid positive amount', 'error');
            return;
        }

        // Выделение памяти в WASM куче
        const datePtr = Module._malloc(date.length + 1);
        const categoryPtr = Module._malloc(category.length + 1);
        const descriptionPtr = Module._malloc(description.length + 1);

        Module.stringToUTF8(date, datePtr, date.length + 1);
        Module.stringToUTF8(category, categoryPtr, category.length + 1);
        Module.stringToUTF8(description, descriptionPtr, description.length + 1);

        const result = Module._jsAddExpense(datePtr, categoryPtr, amount, descriptionPtr);

        Module._free(datePtr);
        Module._free(categoryPtr);
        Module._free(descriptionPtr);

        if (result === 1) {
            showMessage('Expense added successfully', 'success');
            expenseCategory.value = '';
            expenseAmount.value = '';
            expenseDescription.value = '';
            expenseCategory.focus();
        } else {
            showMessage('Failed to add expense. Maximum number of expenses reached.', 'error');
        }
    }

    function handleDeleteExpense(index) {
        const result = Module._jsDeleteExpense(index);
        if (result === 1) {
            showMessage('Expense deleted successfully', 'success');
        } else {
            showMessage('Failed to delete expense. Invalid index.', 'error');
        }
    }

    function handleClearAllExpenses() {
        if (confirm('Are you sure you want to clear all expenses? This action cannot be undone.')) {
            const result = Module._jsClearAllExpenses();
            if (result === 1) {
                showMessage('All expenses cleared successfully', 'success');
            } else {
                showMessage('Failed to clear expenses', 'error');
            }
        }
    }

    // Экспорт функций обновления в глобальную область видимости window
    window.updateExpenseTable = function () {
        if (typeof Module._jsGetExpenseCount !== 'function') return;
        const expenseCount = Module._jsGetExpenseCount();

        expenseTableBody.innerHTML = '';

        if (expenseCount === 0) {
            expenseTableBody.appendChild(noExpensesRow);
            return;
        }

        for (let i = 0; i < expenseCount; i++) {
            const expenseJsonPtr = Module._getExpenseJSON(i);
            if (expenseJsonPtr === 0) continue;

            const expenseJson = Module.UTF8ToString(expenseJsonPtr);
            const expense = JSON.parse(expenseJson);

            Module._freeMemory(expenseJsonPtr);

            const row = document.createElement('tr');

            const dateCell = document.createElement('td');
            dateCell.textContent = expense.date;
            row.appendChild(dateCell);

            const categoryCell = document.createElement('td');
            categoryCell.textContent = expense.category;
            row.appendChild(categoryCell);

            const amountCell = document.createElement('td');
            amountCell.textContent = formatCurrency(expense.amount);
            row.appendChild(amountCell);

            const descriptionCell = document.createElement('td');
            descriptionCell.textContent = expense.description;
            row.appendChild(descriptionCell);

            const actionCell = document.createElement('td');
            const deleteButton = document.createElement('button');
            deleteButton.textContent = 'Delete';
            deleteButton.className = 'delete';
            deleteButton.onclick = function () {
                handleDeleteExpense(i);
            };
            actionCell.appendChild(deleteButton);
            row.appendChild(actionCell);

            expenseTableBody.appendChild(row);
        }
    };

    window.updateTotalExpenses = function (total) {
        totalExpensesElement.textContent = formatCurrency(total);

        if (budgetStatus && typeof Module._jsGetBudgetLimit === 'function') {
            const limit = Module._jsGetBudgetLimit();
            const isExceeded = Module._jsIsBudgetExceeded();

            if (limit > 0) {
                budgetStatus.style.display = 'inline-block';
                if (isExceeded === 1) {
                    budgetStatus.innerText = '⚠️ Limit Exceeded!';
                    budgetStatus.style.backgroundColor = '#f44336';
                    budgetStatus.style.color = 'white';
                } else {
                    const remaining = limit - total;
                    budgetStatus.innerText = '✅ OK (Remaining: ' + formatCurrency(remaining) + ')';
                    budgetStatus.style.backgroundColor = '#4CAF50';
                    budgetStatus.style.color = 'white';
                }
            } else {
                budgetStatus.style.display = 'none';
            }
        }
    };

    window.updateCategoryTotals = function () {
        if (typeof Module._jsGetCategoryCount !== 'function') return;
        const categoryCount = Module._jsGetCategoryCount();

        categoryTotalsElement.innerHTML = '';

        if (categoryCount === 0) {
            categoryTotalsElement.appendChild(noCategoriesMessage);
            return;
        }

        for (let i = 0; i < categoryCount; i++) {
            const categoryJsonPtr = Module._getCategoryTotalJSON(i);
            if (categoryJsonPtr === 0) continue;

            const categoryJson = Module.UTF8ToString(categoryJsonPtr);
            const category = JSON.parse(categoryJson);

            Module._freeMemory(categoryJsonPtr);

            const categoryElement = document.createElement('div');
            categoryElement.className = 'category-total-item';
            categoryElement.textContent = `${category.name}: ${formatCurrency(category.total)}`;

            categoryTotalsElement.appendChild(categoryElement);
        }
    };

    // Навешивание обработчиков событий
    expenseForm.addEventListener('submit', handleAddExpense);
    clearAllBtn.addEventListener('click', handleClearAllExpenses);

    if (budgetLimitInput) {
        budgetLimitInput.addEventListener('input', function (e) {
            const limit = parseFloat(e.target.value) || 0.0;
            if (typeof Module._jsSetBudgetLimit === 'function') {
                Module._jsSetBudgetLimit(limit);
            }
        });
    }
});