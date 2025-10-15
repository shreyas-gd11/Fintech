// script.js - shared by getstarted.html and home.html

/**
 * Determines the investment allocation strategy based on age and investment duration.
 * @param {number} age - The user's age.
 * @param {number} years - The number of years for the investment.
 * @returns {object} An object describing the allocation percentages.
 */
function getAgeAllocation(age, years) {
    if (years < 5) return { onlySafe: true };
    if (age >= 20 && age <= 30) return { large: 30, mid: 25, small: 25, rd: 20 };
    if (age > 30 && age <= 45) return { large: 25, mid: 20, rd: 30, bond: 25 };
    return { large: 15, bond: 35, rd: 50 }; // for age > 45
}

/**
 * Calculates the future value of a systematic investment (like SIP or RD).
 * @param {number} monthlyInvestment - The amount invested each month.
 * @param {number} annualRate - The annual interest rate (e.g., 12 for 12%).
 * @param {number} years - The number of years for the investment.
 * @returns {number} The calculated future value.
 */
function calculateFutureValue(monthlyInvestment, annualRate, years) {
    const n = years * 12; // Number of months
    const i = annualRate / 12 / 100; // Monthly interest rate
    if (i === 0) {
        return monthlyInvestment * n;
    }
    // Formula for FV of a SIP/RD: P * [((1 + i)^n - 1) / i] * (1 + i)
    const fv = monthlyInvestment * (Math.pow(1 + i, n) - 1) / i * (1 + i);
    return Math.round(fv);
}

// Annual return percentages for different investment types
const ANNUAL_RETURNS = {
    large: 12, mid: 14, small: 16, rd: 6.5, bond: 8.5,
    gBond: 7.5, cBond: 8
};
/**
 * Reads form data, calculates the financial plan, and returns the result.
 * @returns {object} An object containing the plan details or an error message.
 */
function calculatePlanFromForm() {
    const ageInput = document.getElementById('age');
    const salaryInput = document.getElementById('salary');
    const expensesInput = document.getElementById('expenses');
    const goalAmountInput = document.getElementById('goalAmount');
    const yearsInput = document.getElementById('years');

    const age = Number(ageInput.value);
    const salary = Number(salaryInput.value);
    const expenses = Number(expensesInput.value);
    const goalAmount = Number(goalAmountInput.value);
    const years = Number(yearsInput.value);

    const term = document.querySelector('input[name="term"]:checked')?.value || 'no';
    const health = document.querySelector('input[name="health"]:checked')?.value || 'no';
    const fund = document.querySelector('input[name="fund"]:checked')?.value || 'no';

    // --- Enhanced Validation ---
    const errors = [];
    if (!age || age < 18) errors.push('Age must be 18 or older.');
    if (!salary || salary <= 0) errors.push('Salary must be a positive number.');
    if (!expenses || expenses < 0) errors.push('Expenses cannot be negative.');
    if (!goalAmount || goalAmount <= 0) errors.push('Goal Amount must be a positive number.');
    if (!years || years < 1) errors.push('Investment Years must be at least 1.');

    if (salary > 0 && expenses > 0 && expenses >= salary) {
        errors.push('Expenses cannot be greater than or equal to salary.');
    }

    if (errors.length > 0) {
        // Join errors into a list for display
        const errorMessage = 'Please fix the following issues:<ul><li>' + errors.join('</li><li>') + '</li></ul>';
        return { error: errorMessage };
    }

    // Basic validation
    if (!age || !salary || !expenses || !goalAmount || !years) {
        return { error: 'Please fill all required fields.' };
    }

    // Remaining after expenses
    const remaining = salary - expenses;
    if (remaining <= 0) {
        return { error: 'No remaining amount after expenses.' };
    }

    // Compulsory deductions if user does NOT have them
    const termCost = term === 'yes' ? 0 : 1000;
    const healthCost = health === 'yes' ? 0 : 1000;
    const emergencyPct = fund === 'yes' ? 0 : 0.20; // 20%

    const emergencyAmount = Math.round(remaining * emergencyPct);

    // Remaining available for investment after deductions
    const investable = remaining - termCost - healthCost - emergencyAmount;
    if (investable <= 0) {
        return { error: 'No investable amount after compulsory deductions.' };
    }

    // Get age-based allocation strategy
    const alloc = getAgeAllocation(age, years);

    // Build the initial result object
    const result = { age, salary, expenses, remaining, goalAmount, years, term, health, fund, termCost, healthCost, emergencyAmount, investable, breakdown: {}, futureValues: {} };

    if (alloc.onlySafe) {
        // For short-term goals, use only safe instruments
        const rd = Math.round(investable * 0.70); // RD is now 70% (was 30% + 40% from FD)
        const gBond = Math.round(investable * 0.15);
        const cBond = investable - rd - gBond;
        result.strategy = 'safe';
        result.breakdown = { rd, gBond, cBond };
    } else {
        // For long-term goals, use an equity + debt mix
        result.strategy = 'mixed';
        const breakdown = {};
        let totalAllocated = 0;

        // Calculate each part of the allocation
        if (alloc.large) breakdown.large = Math.round(investable * (alloc.large / 100));
        if (alloc.mid) breakdown.mid = Math.round(investable * (alloc.mid / 100));
        if (alloc.small) breakdown.small = Math.round(investable * (alloc.small / 100));
        if (alloc.rd) breakdown.rd = Math.round(investable * (alloc.rd / 100));
        if (alloc.bond) breakdown.bond = Math.round(investable * (alloc.bond / 100));
        
        // Sum up allocated amounts to handle rounding errors
        totalAllocated = Object.values(breakdown).reduce((sum, val) => sum + val, 0);
        
        // Adjust the largest allocation to ensure the total matches the investable amount
        if (totalAllocated !== investable && breakdown.large) {
            breakdown.large += (investable - totalAllocated);
        }
        result.breakdown = breakdown;
    }

    // --- Calculate Future Values ---
    let totalFutureValue = 0;
    const futureValues = {};
    for (const [key, monthlyAmount] of Object.entries(result.breakdown)) {
        const fv = calculateFutureValue(monthlyAmount, ANNUAL_RETURNS[key] || 0, years);
        futureValues[key] = fv;
        totalFutureValue += fv;
    }

    return { ...result, futureValues, totalFutureValue };
}

/**
 * Calculates the approximate time in years to reach a specific goal amount.
 * @param {object} plan - The financial plan object.
 * @returns {number|null} The number of years, or null if unreachable.
 */
function calculateTimeToReachGoal(plan) {
    const { goalAmount, breakdown } = plan;
    if (!goalAmount || !breakdown) return null;

    let totalFv = 0;
    let months = 0;

    // Iterate month by month until the goal is reached
    while (totalFv < goalAmount) {
        months++;
        let currentMonthFv = 0;
        const years = months / 12;

        for (const [key, monthlyAmount] of Object.entries(breakdown)) {
            // We use the main future value function with the current number of years
            currentMonthFv += calculateFutureValue(monthlyAmount, ANNUAL_RETURNS[key] || 0, years);
        }
        totalFv = currentMonthFv;

        // Safety break to prevent infinite loops for very large goals
        if (months > plan.years * 12 * 5) return null;
    }
    return parseFloat((months / 12).toFixed(1)); // Return years with one decimal place
}

/**
 * Displays the calculated plan results in the UI.
 * @param {object} plan - The plan object from calculatePlanFromForm.
 */
function displayPlanResults(plan) {
    const resultDiv = document.getElementById('result');
    const adviceDiv = document.getElementById('advice');
    const continueWrap = document.getElementById('continueWrap');

    if (plan.error) {
        resultDiv.style.display = 'block';
        resultDiv.style.color = '#ffcdd2'; // Error color
        resultDiv.innerHTML = `<p><strong>Error:</strong> ${plan.error}</p>`;
        adviceDiv.style.display = 'none';
        continueWrap.style.display = 'none';
        return;
    }

    // Store the plan in a global variable to be saved later
    window.currentPlan = plan;

    // --- Display logic for the plan breakdown (you can customize this) ---
    let breakdownHtml = '<h4>Monthly Allocation Breakdown:</h4>';

    if (plan.termCost > 0) {
        breakdownHtml += `<p>TERM INSURANCE PROVISION: ₹${plan.termCost.toLocaleString()}</p>`;
    }
    if (plan.healthCost > 0) {
        breakdownHtml += `<p>HEALTH INSURANCE PROVISION: ₹${plan.healthCost.toLocaleString()}</p>`;
    }
    if (plan.emergencyAmount > 0) {
        breakdownHtml += `<p>EMERGENCY FUND: ₹${plan.emergencyAmount.toLocaleString()}</p>`;
    }
    for (const [key, value] of Object.entries(plan.breakdown)) {
        const futureValue = plan.futureValues[key] || 0;
        breakdownHtml += `<p>${key.toUpperCase()}: ₹${value.toLocaleString()} <small>(Est. ${plan.years}yr value: ₹${futureValue.toLocaleString()})</small></p>`;
    }
    resultDiv.style.display = 'block';
    resultDiv.style.color = ''; // Reset color
    resultDiv.innerHTML = breakdownHtml;

    // Display total projected value
    resultDiv.innerHTML += `<hr style="border-color:rgba(255,255,255,0.1); margin: 10px 0;"><p><strong>Total Projected Value after ${plan.years} years: ₹${plan.totalFutureValue.toLocaleString()}</strong></p>`;

    // --- Display advice (you can customize this) ---
    let adviceHtml = `<p>Based on your age and goals, we've created a ${plan.strategy} investment strategy.</p>`;

    if (plan.term === 'no' || plan.health === 'no') {
        adviceHtml += '<h4>Insurance Recommendations:</h4>';
        if (plan.term === 'no') {
            adviceHtml += `<p>You indicated you don't have Term Insurance. It's crucial for financial security. <a href="https://onlineinsurance.hdfclife.com/" target="_blank">Learn about Term Insurance</a>.</p>`;
        }
        if (plan.health === 'no') {
            adviceHtml += `<p>You indicated you don't have Health Insurance. Medical emergencies can be costly. <a href="https://www.starhealth.in/lp/health-insurance/" target="_blank">Explore Health Insurance options</a>.</p>`;
        }
    }

    // --- Add advice if goal is reached much faster ---
    // Check if projected value is at least 25% more than the goal
    if (plan.totalFutureValue > plan.goalAmount * 1.25) {
        const yearsToGoal = calculateTimeToReachGoal(plan);
        if (yearsToGoal && yearsToGoal < plan.years) {
            adviceHtml += `<h4>🚀 Plan Performance Insight:</h4>`;
            adviceHtml += `<p>Your current plan is on track to make <strong>₹${plan.totalFutureValue.toLocaleString()}</strong> in ${plan.years} years, which is more than your goal of ₹${plan.goalAmount.toLocaleString()}.</p>`;
            adviceHtml += `<p>This means you could reach your goal of <strong>₹${plan.goalAmount.toLocaleString()}</strong> in just ~<strong>${yearsToGoal} years</strong>. Would you prefer to reach your goal sooner, or continue for the full ${plan.years} years to aim for the higher amount?</p>`;
        }
    }
    adviceDiv.style.display = 'block';
    adviceDiv.innerHTML = adviceHtml;

    continueWrap.style.display = 'block';
}

/**
 * Saves the current plan to localStorage and redirects to the home page.
 */
function savePlanAndRedirect() {
    if (window.currentPlan) {
        localStorage.setItem('financialPlan', JSON.stringify(window.currentPlan));
        window.location.href = 'Home.html';
    } else {
        alert('No plan to save. Please calculate a plan first.');
    }
}

/**
 * Opens a popup to adjust investment allocation percentages.
 */
function openAllocationPopup() {
    const plan = JSON.parse(localStorage.getItem('financialPlan'));
    if (!plan) return;

    const inputsContainer = document.getElementById('allocation-inputs');
    inputsContainer.innerHTML = ''; // Clear previous inputs

    // Calculate current percentages
    for (const [key, value] of Object.entries(plan.breakdown)) {
        const percentage = Math.round((value / plan.investable) * 100);
        const row = document.createElement('div');
        row.className = 'allocation-input-row';
        row.innerHTML = `
            <label for="alloc-${key}">${key.toUpperCase()}</label>
            <input type="number" id="alloc-${key}" data-key="${key}" value="${percentage}" min="0" max="100">
            <span>%</span>
        `;
        inputsContainer.appendChild(row);
    }

    document.getElementById('allocationPopup').style.display = 'flex';
    updateAllocationTotal(); // Initial calculation

    // Add event listeners to inputs to update total on change
    inputsContainer.querySelectorAll('input').forEach(input => {
        input.addEventListener('input', updateAllocationTotal);
    });
}

/**
 * Updates the total percentage display in the allocation popup.
 */
function updateAllocationTotal() {
    const totalSpan = document.getElementById('allocationTotal');
    let total = 0;
    document.querySelectorAll('#allocation-inputs input').forEach(input => {
        total += Number(input.value) || 0;
    });
    totalSpan.textContent = `${total}%`;
    totalSpan.style.color = total === 100 ? 'var(--accent-2)' : '#ffcdd2';
    document.getElementById('saveAllocationBtn').disabled = total !== 100;
}

/**
 * Saves the new allocation, recalculates the plan, and updates the UI.
 */
function saveAdjustedAllocation() {
    const plan = JSON.parse(localStorage.getItem('financialPlan'));
    const oldTotalFutureValue = plan.totalFutureValue;
    if (!plan) return;

    const newBreakdown = {};
    const newAllocations = {};
    document.querySelectorAll('#allocation-inputs input').forEach(input => {
        newAllocations[input.dataset.key] = Number(input.value);
    });

    // Recalculate breakdown based on new percentages
    let totalAllocated = 0;
    const keys = Object.keys(newAllocations);
    keys.forEach((key, index) => {
        if (index === keys.length - 1) { // Last item gets the remainder
            newBreakdown[key] = plan.investable - totalAllocated;
        } else {
            const amount = Math.round(plan.investable * (newAllocations[key] / 100));
            newBreakdown[key] = amount;
            totalAllocated += amount;
        }
    });
    plan.breakdown = newBreakdown;

    // Recalculate future values
    let totalFutureValue = 0;
    const futureValues = {};
    for (const [key, monthlyAmount] of Object.entries(plan.breakdown)) {
        const fv = calculateFutureValue(monthlyAmount, ANNUAL_RETURNS[key] || 0, plan.years);
        futureValues[key] = fv;
        totalFutureValue += fv;
    }
    plan.futureValues = futureValues;
    plan.totalFutureValue = totalFutureValue;

    // Save updated plan and reload dashboard
    localStorage.setItem('financialPlan', JSON.stringify(plan));
    

    // --- Show feedback message inside the popup ---
    const riskAnalysisDiv = document.getElementById('risk-analysis');
    if (plan.totalFutureValue > oldTotalFutureValue) {
        const increase = plan.totalFutureValue - oldTotalFutureValue;
        riskAnalysisDiv.innerHTML = `<p>✅ Great adjustment! Your projected value has increased by <strong>₹${increase.toLocaleString()}</strong>.</p>`;
        riskAnalysisDiv.style.display = 'block';
    } else {
        riskAnalysisDiv.style.display = 'none'; // Hide if no improvement
    }

    // Clear old chart before reloading
    const chartContainer = document.querySelector('.right');
    chartContainer.innerHTML = `<canvas id="pieChart" width="420" height="420"></canvas><div class="progress-row"><div id="progressPercent" class="progress-percent"></div><div class="progress-bar"><i id="progressFill" style="width:0%"></i></div></div>`;
    // Reload dashboard to reflect changes in the background
    loadDashboard();
}

/**
 * Loads the plan from localStorage and renders the dashboard on Home.html.
 */
function loadDashboard() {
    const plan = JSON.parse(localStorage.getItem('financialPlan'));
    if (!plan) {
        document.querySelector('.dashboard').innerHTML = '<h2>No plan found. <a href="GetStarted.html">Create one now</a>.</h2>';
        return;
    }

    // --- Render Summary (you can customize this) ---
    const summaryBox = document.getElementById('summary');
    summaryBox.innerHTML = `<p>Investable Amount: ₹${plan.investable.toLocaleString()}/month</p>`;
    // Add more summary details here...

    // --- Render Pie Chart ---
    const ctx = document.getElementById('pieChart').getContext('2d');
    new Chart(ctx, {
        type: 'pie',
        data: {
            labels: Object.keys(plan.breakdown).map(k => k.toUpperCase()),
            datasets: [{
                data: Object.values(plan.breakdown),
                // Updated color palette to better match the background image
                backgroundColor: [
                    '#FBBF24', // Amber
                    '#60A5FA', // Soft Blue
                    '#34D399', // Emerald Green
                    '#F87171', // Soft Red
                    '#A78BFA', // Violet
                ],
                borderColor: 'rgba(12, 22, 38, 0.5)', // Adds a subtle border to slices
                borderWidth: 2,
            }]
        },
        options: { responsive: true, maintainAspectRatio: true }
    });


}

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    // --- Scroll Animation Logic for Landing Page ---
    // Check if we are on the landing page by looking for a specific element
    if (document.querySelector('.hero-section')) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target); // Animate only once
                }
            });
        }, {
            threshold: 0.1 // Trigger when 10% of the element is visible
        });

        // Find all elements to animate
        const elementsToAnimate = document.querySelectorAll('.feature-card, .detailed-feature-card, .how-it-works-step, .video-placeholder, .contact-card');
        elementsToAnimate.forEach(el => {
            el.classList.add('fade-in-on-scroll');
            observer.observe(el);
        });
    }

    // --- GetStarted.html Logic ---
    const calculateBtn = document.getElementById('calculateBtn');
    if (calculateBtn) {
        // Prevent the form from actually submitting and reloading the page
        const planForm = document.getElementById('planForm');
        if (planForm) {
            planForm.addEventListener('submit', (e) => {
                e.preventDefault();
            });
        }

        calculateBtn.addEventListener('click', () => {
            const plan = calculatePlanFromForm();
            displayPlanResults(plan);
        });
    }

    const confirmBtn = document.getElementById('confirmBtn');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', savePlanAndRedirect);
    }

    // --- Home.html Logic ---
    if (document.getElementById('pieChart')) {
        loadDashboard();

        const editFullPlanBtn = document.getElementById('editFullPlanBtn');
        const adjustAllocationBtn = document.getElementById('adjustAllocationBtn');
        const saveAllocationBtn = document.getElementById('saveAllocationBtn');
        const allocationPopup = document.getElementById('allocationPopup');

        if (editFullPlanBtn) {
            editFullPlanBtn.addEventListener('click', () => {
                window.location.href = 'GetStarted.html';
            });
        }

        if (adjustAllocationBtn) {
            adjustAllocationBtn.addEventListener('click', openAllocationPopup);
        }

        if (saveAllocationBtn) {
            saveAllocationBtn.addEventListener('click', saveAdjustedAllocation);
        }
        // Close popup if clicking outside the card
        allocationPopup.addEventListener('click', (e) => {
            if (e.target === allocationPopup) allocationPopup.style.display = 'none';
        });
    }

    // --- login.html Logic ---
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        const loginBtn = document.getElementById('loginBtn');
        loginBtn.addEventListener('click', () => {
            const identifier = document.getElementById('loginIdentifier').value;
            const password = document.getElementById('loginPassword').value;

            if (!identifier || !password) {
                alert('Please enter your identifier and password.');
                return;
            }

            // Placeholder login logic
            alert('Login successful! Redirecting to your dashboard.');
            // In a real app, you would verify credentials with a backend
            // and then redirect.
            window.location.href = 'Home.html';
        });
    }

    // --- Expenses.html Logic ---
    const linkAccountBtn = document.getElementById('linkAccountBtn');
    if (linkAccountBtn) {
        linkAccountBtn.addEventListener('click', () => {
            alert('Thank you for your interest! This feature is under development and will be available soon.');
        });
    }

    // --- signup.html Logic ---
    const createAccountBtn = document.getElementById('createAccountBtn');
    if (createAccountBtn) {
        const signupForm = createAccountBtn.closest('form');
        createAccountBtn.addEventListener('click', () => {
            if (signupForm && signupForm.checkValidity()) {
            alert('Thank you for signing up! This is a demo. In a real application, your account would be created.');
            } else {
                alert('Please fill out all required fields correctly.');
            }
        });
    }

    // --- view.html & other simple login forms ---
    const viewLoginBtn = document.getElementById('viewLoginBtn');
    if (viewLoginBtn) {
        viewLoginBtn.addEventListener('click', () => {
            const secondFactorLabel = document.getElementById('secondFactorLabel');
            if (secondFactorLabel && secondFactorLabel.style.display === 'none') {
                // If OTP field is hidden, show it (like requesting an OTP)
                secondFactorLabel.style.display = 'block';
                document.getElementById('secondFactorInput')?.focus();
                alert('OTP has been sent! (This is a demo)');
            } else {
                alert('This is a demo login. In a real app, this would verify your credentials and log you in.');
            }
        });
    }

    // --- Portfolio.html (Login Page) Logic ---
    if (document.querySelector('.login-tabs')) {
        const tabs = document.querySelectorAll('.login-tab');
        const input = document.getElementById('loginIdentifier');
 
        if (input) { // Ensure the main input exists before proceeding
            const placeholders = {
                phone: 'Enter 10-digit mobile number',
                clientid: 'Enter your Client ID'
            };

            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    // Remove active class from all tabs
                    tabs.forEach(t => t.classList.remove('active'));
                    // Add active class to the clicked tab
                    tab.classList.add('active');
                    // Update placeholder
                    const type = tab.dataset.type;
                    input.placeholder = placeholders[type];
                });
            });
        }

        // --- New OTP Login Flow Logic for portfolio.html ---
        // This logic is specific to portfolio.html, so we check for its unique elements.
        const loginBtn = document.getElementById('loginBtn');
        if (loginBtn && document.getElementById('secondFactorLabel')) {
            const secondFactorLabel = document.getElementById('secondFactorLabel');
            const secondFactorInput = document.getElementById('secondFactorInput');
            let isOtpRequested = false; // State to track login flow

            loginBtn.addEventListener('click', async () => {
                const identifier = input.value;

                if (!isOtpRequested) {
                    // --- Step 1: Request OTP ---
                    if (identifier.length < 8) {
                        alert('Please enter a valid Client ID or Phone Number.');
                        return;
                    }

                    loginBtn.disabled = true;
                    loginBtn.textContent = 'Sending...';

                    // **BACKEND CALL REMOVED**
                    // This now simulates a successful OTP request without a server.
                    try {
                        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate network delay
                        console.log(`Requesting OTP for: ${identifier}`);

                        secondFactorLabel.style.display = 'block';
                        secondFactorInput.focus();
                        loginBtn.textContent = 'Login with OTP';
                        isOtpRequested = true;
                        alert('OTP sent! (For this demo, use 123456)');
                    } catch (error) {
                        alert(error.message || 'Failed to send OTP. Please check the number/ID.');
                    } finally {
                        loginBtn.disabled = false;
                    }

                } else {
                    // --- Step 2: Verify OTP and Redirect ---
                    const otp = secondFactorInput.value;
                    if (otp.length !== 6) {
                        alert('Please enter a valid 6-digit OTP.');
                        return;
                    }

                    // **BACKEND CALL REMOVED**
                    // This now simulates OTP verification without a server.
                    try {
                        await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate network delay
                        console.log(`Verifying OTP: ${otp} for: ${identifier}`);

                        if (otp !== '123456') {
                            throw new Error('Invalid OTP. Please try again. (Hint: use 123456 for this demo)');
                        }
                        // On successful verification, redirect to the portfolio
                        window.location.href = 'portfolio-details.html';
                    } catch (error) {
                        alert(error.message || 'An error occurred during verification.');
                    }
                }
            });
        }
    }

    // --- Signup.html Logic ---
    if (document.getElementById('togglePassword')) {
        const togglePassword = document.getElementById('togglePassword');
        const passwordInput = document.getElementById('signupPassword');

        togglePassword.addEventListener('click', function () {
            // Toggle the type attribute
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            
            // Toggle the button text
            if (type === 'password') {
                this.textContent = 'Show';
            } else {
                this.textContent = 'Hide';
            }
        });
    }
});