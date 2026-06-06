/**
 * main.c - Budget Planner / Expense Tracker WebAssembly Application
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <emscripten.h>

#define MAX_EXPENSES 100
#define MAX_STRING_LENGTH 100
#define MAX_CATEGORIES 10

// Структуры
typedef struct {
    char date[MAX_STRING_LENGTH];
    char category[MAX_STRING_LENGTH];
    double amount;
    char description[MAX_STRING_LENGTH];
} ExpenseEntry;

typedef struct {
    char name[MAX_STRING_LENGTH];
    double total;
} CategoryTotal;

// Глобальные переменные
ExpenseEntry expenses[MAX_EXPENSES];
CategoryTotal categoryTotals[MAX_CATEGORIES];
int expenseCount = 0;
int categoryCount = 0;
double budgetLimit = 0.0;

// Декларации внутренних функций
void updateCategoryTotals();
double calculateTotalExpenses();
void updateUI();

// Реализация бизнес-логики (C)
int addExpense(const char* date, const char* category, double amount, const char* description) {
    if (expenseCount >= MAX_EXPENSES) {
        return 0;
    }
    
    ExpenseEntry* newExpense = &expenses[expenseCount];
    
    strncpy(newExpense->date, date, MAX_STRING_LENGTH - 1);
    newExpense->date[MAX_STRING_LENGTH - 1] = '\0';
    
    strncpy(newExpense->category, category, MAX_STRING_LENGTH - 1);
    newExpense->category[MAX_STRING_LENGTH - 1] = '\0';
    
    newExpense->amount = amount;
    
    strncpy(newExpense->description, description, MAX_STRING_LENGTH - 1);
    newExpense->description[MAX_STRING_LENGTH - 1] = '\0';
    
    expenseCount++;
    
    updateCategoryTotals();
    updateUI();
    return 1;
}

int deleteExpense(int index) {
    if (index < 0 || index >= expenseCount) {
        return 0;
    }
    
    for (int i = index; i < expenseCount - 1; i++) {
        expenses[i] = expenses[i + 1];
    }
    
    expenseCount--;
    updateCategoryTotals();
    updateUI();
    return 1;
}

int clearAllExpenses() {
    expenseCount = 0;
    categoryCount = 0;
    updateUI();
    return 1;
}

double calculateTotalExpenses() {
    double total = 0.0;
    for (int i = 0; i < expenseCount; i++) {
        total += expenses[i].amount;
    }
    return total;
}

void updateCategoryTotals() {
    categoryCount = 0;
    for (int i = 0; i < MAX_CATEGORIES; i++) {
        categoryTotals[i].name[0] = '\0';
        categoryTotals[i].total = 0.0;
    }
    
    for (int i = 0; i < expenseCount; i++) {
        const char* category = expenses[i].category;
        double amount = expenses[i].amount;
        
        int categoryIndex = -1;
        for (int j = 0; j < categoryCount; j++) {
            if (strcmp(categoryTotals[j].name, category) == 0) {
                categoryIndex = j;
                break;
            }
        }
        
        if (categoryIndex == -1) {
            if (categoryCount >= MAX_CATEGORIES) {
                continue;
            }
            categoryIndex = categoryCount;
            strncpy(categoryTotals[categoryIndex].name, category, MAX_STRING_LENGTH - 1);
            categoryTotals[categoryIndex].name[MAX_STRING_LENGTH - 1] = '\0';
            categoryTotals[categoryIndex].total = 0.0;
            categoryCount++;
        }
        
        categoryTotals[categoryIndex].total += amount;
    }
}

// Функции-мосты (Интерфейс экспорта для JavaScript)
EMSCRIPTEN_KEEPALIVE
int jsAddExpense(const char* date, const char* category, double amount, const char* description) {
    return addExpense(date, category, amount, description);
}

EMSCRIPTEN_KEEPALIVE
int jsDeleteExpense(int index) {
    return deleteExpense(index);
}

EMSCRIPTEN_KEEPALIVE
int jsClearAllExpenses() {
    return clearAllExpenses();
}

EMSCRIPTEN_KEEPALIVE
int jsGetExpenseCount() {
    return expenseCount;
}

EMSCRIPTEN_KEEPALIVE
int jsGetCategoryCount() {
    return categoryCount;
}

EMSCRIPTEN_KEEPALIVE
void jsSetBudgetLimit(double limit) {
    budgetLimit = limit;
    updateUI();
}

EMSCRIPTEN_KEEPALIVE
double jsGetBudgetLimit() {
    return budgetLimit;
}

EMSCRIPTEN_KEEPALIVE
int jsIsBudgetExceeded() {
    if (budgetLimit > 0.0 && calculateTotalExpenses() > budgetLimit) {
        return 1;
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
char* getExpenseJSON(int index) {
    if (index < 0 || index >= expenseCount) return NULL;
    ExpenseEntry* expense = &expenses[index];
    char* json = (char*)malloc(MAX_STRING_LENGTH * 4);
    if (json == NULL) return NULL;
    
    sprintf(json, "{\"date\":\"%s\",\"category\":\"%s\",\"amount\":%.2f,\"description\":\"%s\"}",
            expense->date, expense->category, expense->amount, expense->description);
    return json;
}

EMSCRIPTEN_KEEPALIVE
char* getCategoryTotalJSON(int index) {
    if (index < 0 || index >= categoryCount) return NULL;
    CategoryTotal* category = &categoryTotals[index];
    char* json = (char*)malloc(MAX_STRING_LENGTH * 2);
    if (json == NULL) return NULL;
    
    sprintf(json, "{\"name\":\"%s\",\"total\":%.2f}", category->name, category->total);
    return json;
}

EMSCRIPTEN_KEEPALIVE
void freeMemory(char* ptr) {
    free(ptr);
}

// Функция синхронизации состояния C -> UI JavaScript
void updateUI() {
    // Обновляем таблицу расходов
    emscripten_run_script("if(window.updateExpenseTable) window.updateExpenseTable();");
    
    // Передаем текущую сумму расходов в функцию обновления итогов
    double total = calculateTotalExpenses();
    char scriptBuffer[128];
    sprintf(scriptBuffer, "if(window.updateTotalExpenses) window.updateTotalExpenses(%.2f);", total);
    emscripten_run_script(scriptBuffer);
    
    // Обновляем категории
    emscripten_run_script("if(window.updateCategoryTotals) window.updateCategoryTotals();");
}

int main() {
    // Точка входа модуля. Инициализирует UI при старте
    updateUI();
    return 0;
}