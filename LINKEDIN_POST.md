One AI planned my event. Two more argued with it until the plan actually worked. 🎯

For #PromptWars by @Syntax Squad × @Hack2skill, I built **Agent Trio**, an AI event planner where three agents check each other's work:

🧠 **Mastermind** splits the event into steps. 🛠️ **Workhorse** builds the schedule, budget and checklist. 😈 **Devil's Advocate** hunts for what will go wrong and sends it back.

What makes it different:
• **It argues with itself, visibly.** Every catch and fix shows live, e.g. "Catering ₹5,400 → ₹4,000, budget now within limit", over up to 3 review rounds.
• **Code checks the maths, AI checks the common sense.** Budget sums, time clashes and deadlines are verified in code; "Verified ✓" only when nothing critical is left. An impossible ₹2,000-for-100-guests brief gets flagged honestly, not faked.
• **What-if sliders** re-plan the current plan when the budget or guest count changes, instead of starting over.

Built in one morning with Claude Code leading Antigravity CLI and GitHub Copilot CLI in parallel, running on Gemini 3.5 Flash-Lite and Google Cloud Run.

🔗 Try it (on Google Cloud Run): https://agent-trio-42869542682.asia-south1.run.app
💻 Code + every prompt: https://github.com/MdKasif0/agent-trio

#PromptWars #Hack2skill #BuildWithAI
