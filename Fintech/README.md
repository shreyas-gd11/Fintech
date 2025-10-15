This small app calculates a simple monthly financial plan and displays a pie chart on the Home page.

What I changed (Oct 2025):
- SIP is now split into Small-cap, Mid-cap and Large-cap buckets (20% / 30% / 50%).
- `GetStarted.html` saves `sipSmallCapAmt`, `sipMidCapAmt`, `sipLargeCapAmt` and their FVs into localStorage.
- `Home.html` shows the SIP split in the side summary and the pie chart now focuses only on **Monthly Investments** (the three SIP slices plus the RD contribution).

How to test locally:
1. Open `GetStarted.html` in a browser, fill salary/expenses/goal/years and choose whether you already have Term/Health/Emergency. Click "Calculate Plan" then "Continue → Home".
2. On `Home.html` you should see the summary with Small/Mid/Large SIP lines and a pie chart showing those plus other contribution slices.

Notes:
- The SIP split percentages are currently fixed (small 20%, mid 30%, large 50%). If you want to make them configurable in the UI, I can add inputs and persist them.
