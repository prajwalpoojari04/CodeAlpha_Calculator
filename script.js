// ===== CalcNova Smart Calculator =====
// A modern calculator with history and theme support

// ===== DOM Elements =====
const expressionDisplay = document.getElementById('expression');
const resultDisplay = document.getElementById('result');
const buttons = document.querySelectorAll('.btn');
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.querySelector('.theme-icon');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');

// ===== Calculator State =====
let currentExpression = '';
let currentResult = '0';
let shouldResetExpression = false;
let history = [];

// ===== Theme Management =====
function initTheme() {
    const savedTheme = localStorage.getItem('calcnova-theme');
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
        updateThemeIcon(savedTheme);
    } else {
        // Default to dark theme
        document.documentElement.setAttribute('data-theme', 'dark');
        updateThemeIcon('dark');
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('calcnova-theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    themeIcon.textContent = theme === 'dark' ? '🌙' : '☀️';
}

// ===== History Management =====
function initHistory() {
    const savedHistory = localStorage.getItem('calcnova-history');
    if (savedHistory) {
        try {
            history = JSON.parse(savedHistory);
            renderHistory();
        } catch (e) {
            console.error('Error loading history:', e);
            history = [];
        }
    }
}

function saveHistory() {
    localStorage.setItem('calcnova-history', JSON.stringify(history));
}

function addToHistory(expression, result) {
    // Avoid adding duplicate consecutive entries
    if (history.length > 0 && 
        history[0].expression === expression && 
        history[0].result === result) {
        return;
    }

    history.unshift({ expression, result });
    
    // Keep only last 20 entries
    if (history.length > 20) {
        history = history.slice(0, 20);
    }

    saveHistory();
    renderHistory();
}

function clearHistory() {
    history = [];
    saveHistory();
    renderHistory();
}

function renderHistory() {
    if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-history">No calculations yet</p>';
        return;
    }

    historyList.innerHTML = history.map(item => `
        <div class="history-item">
            <div class="history-expression">${escapeHtml(item.expression)}</div>
            <div class="history-result">${escapeHtml(item.result)}</div>
        </div>
    `).join('');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== Calculator Logic =====
function updateDisplay() {
    expressionDisplay.textContent = currentExpression || '';
    resultDisplay.textContent = currentResult;
    
    // Remove error class if present
    resultDisplay.classList.remove('error');
}

function handleNumber(num) {
    if (shouldResetExpression) {
        currentExpression = '';
        shouldResetExpression = false;
    }

    // Prevent leading zeros
    if (num === '0' && currentExpression === '0') {
        return;
    }

    // If expression is empty or starts with operator, start fresh
    if (currentExpression === '' || currentExpression === '0') {
        currentExpression = num;
    } else {
        currentExpression += num;
    }

    currentResult = currentExpression;
    updateDisplay();
}

function handleOperator(op) {
    if (shouldResetExpression) {
        shouldResetExpression = false;
    }

    // Don't allow operator at start (except minus for negative numbers)
    if (currentExpression === '' && op !== '-') {
        return;
    }

    // Don't allow consecutive operators
    const lastChar = currentExpression.slice(-1);
    if (isOperator(lastChar) && isOperator(op)) {
        // Replace the last operator
        currentExpression = currentExpression.slice(0, -1) + op;
    } else {
        currentExpression += op;
    }

    currentResult = currentExpression;
    updateDisplay();
}

function handleDecimal() {
    if (shouldResetExpression) {
        currentExpression = '';
        shouldResetExpression = false;
    }

    // Find the last number in the expression
    const parts = currentExpression.split(/[\+\-\×\÷%]/);
    const lastNumber = parts[parts.length - 1];

    // Don't allow multiple decimals in the same number
    if (lastNumber.includes('.')) {
        return;
    }

    // If expression is empty or ends with operator, add 0 before decimal
    if (currentExpression === '' || isOperator(currentExpression.slice(-1))) {
        currentExpression += '0.';
    } else {
        currentExpression += '.';
    }

    currentResult = currentExpression;
    updateDisplay();
}

function handleClear() {
    currentExpression = '';
    currentResult = '0';
    shouldResetExpression = false;
    updateDisplay();
}

function handleDelete() {
    if (shouldResetExpression) {
        handleClear();
        return;
    }

    if (currentExpression.length > 0) {
        currentExpression = currentExpression.slice(0, -1);
        currentResult = currentExpression || '0';
    } else {
        currentResult = '0';
    }

    updateDisplay();
}

function handleEquals() {
    if (currentExpression === '' || shouldResetExpression) {
        return;
    }

    try {
        const result = calculate(currentExpression);
        
        if (result === null) {
            showError('Invalid calculation');
            return;
        }

        // Add to history
        addToHistory(currentExpression, formatResult(result));

        // Update display
        currentExpression = formatResult(result);
        currentResult = formatResult(result);
        shouldResetExpression = true;
        updateDisplay();

    } catch (error) {
        showError('Invalid calculation');
        console.error('Calculation error:', error);
    }
}

function calculate(expression) {
    // Handle percentage first - convert percentages to decimal values
    let processedExpression = expression.replace(/(\d+\.?\d*)%/g, (match, num) => {
        return (parseFloat(num) / 100).toString();
    });

    // Normalize display operators to standard operators for validation
    let normalizedExpression = processedExpression
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-');

    // Validate the normalized expression
    if (!isValidExpression(normalizedExpression)) {
        return null;
    }

    // Parse expression into tokens (numbers and operators)
    const tokens = parseExpression(processedExpression);
    
    if (tokens.length === 0 || !tokens[0]) {
        return null;
    }

    // Evaluate left to right
    let result = parseFloat(tokens[0]);
    
    if (isNaN(result)) {
        return null;
    }

    for (let i = 1; i < tokens.length; i += 2) {
        const operator = tokens[i];
        const nextNumber = parseFloat(tokens[i + 1]);
        
        if (isNaN(nextNumber)) {
            return null;
        }

        switch (operator) {
            case '+':
                result = result + nextNumber;
                break;
            case '-':
                result = result - nextNumber;
                break;
            case '*':
                result = result * nextNumber;
                break;
            case '/':
                if (nextNumber === 0) {
                    return null; // Division by zero
                }
                result = result / nextNumber;
                break;
            default:
                return null;
        }

        // Check for invalid results during calculation
        if (!isFinite(result) || isNaN(result)) {
            return null;
        }
    }

    return result;
}

function parseExpression(expression) {
    // Replace display operators with standard operators for parsing
    let normalized = expression
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-');

    // Split by operators while keeping the operators
    const tokens = [];
    let currentNumber = '';
    let expectNumber = true; // Start expecting a number (allows negative at start)
    
    for (let i = 0; i < normalized.length; i++) {
        const char = normalized[i];
        
        if (char === '+' || char === '-' || char === '*' || char === '/') {
            if (expectNumber && char === '-') {
                // This is a negative sign, part of the number
                currentNumber += char;
                expectNumber = false;
            } else {
                // This is an operator
                if (currentNumber !== '') {
                    tokens.push(currentNumber);
                    currentNumber = '';
                }
                tokens.push(char);
                expectNumber = true; // After operator, expect number (can be negative)
            }
        } else if (char === '.' || (char >= '0' && char <= '9')) {
            currentNumber += char;
            expectNumber = false;
        }
    }
    
    // Add the last number
    if (currentNumber !== '') {
        tokens.push(currentNumber);
    }

    return tokens;
}

function isValidExpression(expr) {
    // Check for empty expression
    if (!expr || expr.trim() === '') {
        return false;
    }

    // Check for invalid characters (allow numbers, operators, decimal, spaces)
    if (!/^[\d\.\+\-\*\/\%\s]+$/.test(expr)) {
        return false;
    }

    // Check for consecutive operators (but allow negative numbers like --5)
    const trimmed = expr.replace(/\s/g, '');
    if (/[\+\*\/]{2,}/.test(trimmed) || /-{3,}/.test(trimmed)) {
        return false;
    }

    // Check for operators at the end
    if (/[\+\-\*\/\%]$/.test(expr.trim())) {
        return false;
    }

    // Check for operators at the start (except minus for negative numbers)
    if (/^[+\*\/\%]/.test(expr.trim())) {
        return false;
    }

    // Check that expression has at least one number
    if (!/\d/.test(expr)) {
        return false;
    }

    return true;
}

function formatResult(result) {
    // Handle very large or very small numbers
    if (Math.abs(result) > 1e15 || (Math.abs(result) < 1e-10 && result !== 0)) {
        return result.toExponential(6);
    }

    // Round to avoid floating point errors
    const rounded = Math.round(result * 1e10) / 1e10;
    
    // Remove trailing zeros
    return parseFloat(rounded.toString()).toString();
}

function showError(message) {
    currentResult = message;
    resultDisplay.classList.add('error');
    updateDisplay();
    shouldResetExpression = true;
}

function isOperator(char) {
    return ['+', '-', '×', '÷', '%'].includes(char);
}

// ===== Button Click Handler =====
function handleButtonClick(e) {
    const button = e.currentTarget;
    const action = button.dataset.action;
    const value = button.dataset.value;

    // Add visual feedback
    button.style.transform = 'scale(0.95)';
    setTimeout(() => {
        button.style.transform = '';
    }, 100);

    switch (action) {
        case 'number':
            handleNumber(value);
            break;
        case 'operator':
            handleOperator(value);
            break;
        case 'decimal':
            handleDecimal();
            break;
        case 'clear':
            handleClear();
            break;
        case 'delete':
            handleDelete();
            break;
        case 'equals':
            handleEquals();
            break;
    }
}

// ===== Keyboard Support =====
function handleKeyboard(e) {
    const key = e.key;

    // Prevent default for calculator keys
    if (/^[0-9\+\-\*\/\.\=EnterBackspaceEscape]$/.test(key)) {
        e.preventDefault();
    }

    switch (key) {
        case '0':
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
        case '7':
        case '8':
        case '9':
            handleNumber(key);
            break;
        case '+':
            handleOperator('+');
            break;
        case '-':
            handleOperator('-');
            break;
        case '*':
            handleOperator('×');
            break;
        case '/':
            handleOperator('÷');
            break;
        case '.':
            handleDecimal();
            break;
        case 'Enter':
        case '=':
            handleEquals();
            break;
        case 'Backspace':
            handleDelete();
            break;
        case 'Escape':
            handleClear();
            break;
        case '%':
            handleOperator('%');
            break;
    }
}

// ===== Event Listeners =====
function initEventListeners() {
    // Button clicks
    buttons.forEach(button => {
        button.addEventListener('click', handleButtonClick);
    });

    // Theme toggle
    themeToggle.addEventListener('click', toggleTheme);

    // Clear history
    clearHistoryBtn.addEventListener('click', clearHistory);

    // Keyboard support
    document.addEventListener('keydown', handleKeyboard);
}

// ===== Initialize App =====
function init() {
    initTheme();
    initHistory();
    initEventListeners();
    updateDisplay();
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
