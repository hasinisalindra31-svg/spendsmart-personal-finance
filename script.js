/* ==========================================================================
   SpendSmart — Personal Expense Tracker Logic (Vanilla JavaScript)
   ========================================================================== */

(function () {
  "use strict";

  // Key used to store transactions inside the browser's localStorage
  const STORAGE_KEY = "spendsmart_transactions_v1";

  // Allowed categories defined by the application
  const CATEGORIES = [
    "Food",
    "Travel",
    "Shopping",
    "Education",
    "Bills",
    "Salary",
    "Other",
  ];

  // Application State
  let transactions = [];
  let currentType = "expense";
  let selectedCategory = "All";
  let searchQuery = "";
  let chartBarHitboxes = [];
  let hoveredBarIndex = -1;
  let toastTimeoutId = null;

  // DOM Element References
  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const openSidebarBtn = document.getElementById("openSidebarBtn");
  const closeSidebarBtn = document.getElementById("closeSidebarBtn");
  const navLinks = document.querySelectorAll(".nav-link");

  const quickAddBtn = document.getElementById("quickAddBtn");
  const resetDemoBtn = document.getElementById("resetDemoBtn");
  const clearAllBtn = document.getElementById("clearAllBtn");
  const confirmBanner = document.getElementById("confirmBanner");
  const confirmClearBtn = document.getElementById("confirmClearBtn");
  const cancelClearBtn = document.getElementById("cancelClearBtn");

  const totalIncomeEl = document.getElementById("totalIncome");
  const totalExpensesEl = document.getElementById("totalExpenses");
  const netBalanceEl = document.getElementById("netBalance");
  const incomeCountMetaEl = document.getElementById("incomeCountMeta");
  const expenseCountMetaEl = document.getElementById("expenseCountMeta");
  const balanceStatusMetaEl = document.getElementById("balanceStatusMeta");
  const savingsRateTextEl = document.getElementById("savingsRateText");

  const transactionForm = document.getElementById("transactionForm");
  const typeExpenseBtn = document.getElementById("typeExpenseBtn");
  const typeIncomeBtn = document.getElementById("typeIncomeBtn");
  const amountInput = document.getElementById("amountInput");
  const dateInput = document.getElementById("dateInput");
  const categoryInput = document.getElementById("categoryInput");
  const descriptionInput = document.getElementById("descriptionInput");
  const formErrorEl = document.getElementById("formError");

  const chartContainer = document.getElementById("chartContainer");
  const expenseChartCanvas = document.getElementById("expenseChart");
  const chartTooltip = document.getElementById("chartTooltip");
  const chartEmptyState = document.getElementById("chartEmptyState");
  const chartHighlightStat = document.getElementById("chartHighlightStat");
  const topCategoryValue = document.getElementById("topCategoryValue");
  const avgMonthlySpend = document.getElementById("avgMonthlySpend");

  const searchInput = document.getElementById("searchInput");
  const categoryFilterSelect = document.getElementById("categoryFilter");
  const categoryFilterBar = document.getElementById("categoryFilterBar");
  const transactionsBody = document.getElementById("transactionsBody");
  const tableCountMeta = document.getElementById("tableCountMeta");
  const tableEmptyState = document.getElementById("tableEmptyState");
  const emptyStateTitle = document.getElementById("emptyStateTitle");
  const emptyStateDesc = document.getElementById("emptyStateDesc");
  const emptyResetDemoBtn = document.getElementById("emptyResetDemoBtn");
  const emptyClearFilterBtn = document.getElementById("emptyClearFilterBtn");

  const toastEl = document.getElementById("toast");

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */

  // Format a number as US Dollar currency (e.g., $1,250.00)
  function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  // Return today's date in YYYY-MM-DD format for <input type="date">
  function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Create a YYYY-MM-DD date string shifted by N months from today
  function getRelativeDateISO(monthsAgo, dayOfMonth) {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
    const maxDays = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const safeDay = Math.min(dayOfMonth, maxDays);
    const year = target.getFullYear();
    const month = String(target.getMonth() + 1).padStart(2, "0");
    const day = String(safeDay).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Format YYYY-MM-DD into a readable date like "Dec 04, 2026"
  function formatDisplayDate(isoDate) {
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  }

  // Format YYYY-MM into a short chart label like "Dec '26"
  function formatMonthLabel(monthKey) {
    const [year, month] = monthKey.split("-");
    const dateObj = new Date(Number(year), Number(month) - 1, 1);
    const shortMonth = dateObj.toLocaleDateString("en-US", { month: "short" });
    return `${shortMonth} '${year.slice(-2)}`;
  }

  // Generate a unique ID for each transaction
  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `txn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  // Show a temporary status message at the bottom right
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;

    if (toastTimeoutId) {
      clearTimeout(toastTimeoutId);
    }

    toastTimeoutId = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  /* ------------------------------------------------------------------------
     Sample Demo Dataset & localStorage Persistence
     ------------------------------------------------------------------------ */

  function createSampleTransactions() {
    return [
      {
        id: generateId(),
        type: "income",
        amount: 1850.0,
        category: "Salary",
        date: getRelativeDateISO(0, 1),
        description: "Software Engineering Intern Stipend",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 420.0,
        category: "Bills",
        date: getRelativeDateISO(0, 3),
        description: "Shared Apartment Rent & Utilities",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 64.5,
        category: "Food",
        date: getRelativeDateISO(0, 5),
        description: "Weekly Groceries & Fresh Produce",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 48.0,
        category: "Travel",
        date: getRelativeDateISO(0, 7),
        description: "Monthly Student Metro Pass",
      },
      {
        id: generateId(),
        type: "income",
        amount: 320.0,
        category: "Other",
        date: getRelativeDateISO(1, 18),
        description: "Freelance Portfolio Website Fix",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 129.99,
        category: "Education",
        date: getRelativeDateISO(1, 14),
        description: "Algorithms & Data Structures Textbooks",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 86.4,
        category: "Shopping",
        date: getRelativeDateISO(1, 9),
        description: "Ergonomic Wireless Mouse & Desk Lamp",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 390.0,
        category: "Bills",
        date: getRelativeDateISO(1, 3),
        description: "Apartment Rent & Fiber Internet",
      },
      {
        id: generateId(),
        type: "income",
        amount: 1850.0,
        category: "Salary",
        date: getRelativeDateISO(1, 1),
        description: "Software Engineering Intern Stipend",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 215.75,
        category: "Food",
        date: getRelativeDateISO(2, 20),
        description: "Campus Dining & Coffee Shop Visits",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 145.0,
        category: "Travel",
        date: getRelativeDateISO(2, 11),
        description: "Weekend Train Ticket Home",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 310.0,
        category: "Bills",
        date: getRelativeDateISO(3, 5),
        description: "Housing Utilities & Phone Plan",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 94.2,
        category: "Shopping",
        date: getRelativeDateISO(3, 16),
        description: "Running Shoes Replacement",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 265.0,
        category: "Education",
        date: getRelativeDateISO(4, 12),
        description: "Cloud Certification Exam Voucher",
      },
      {
        id: generateId(),
        type: "expense",
        amount: 180.5,
        category: "Food",
        date: getRelativeDateISO(5, 19),
        description: "Group Study Pizza & Groceries",
      },
    ];
  }

  function loadTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        // First time opening SpendSmart: load demo data
        transactions = createSampleTransactions();
        saveTransactions();
        return;
      }

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        transactions = parsed.filter(isValidTransactionObject);
      } else {
        transactions = [];
      }
    } catch (error) {
      transactions = [];
    }
  }

  function isValidTransactionObject(item) {
    return (
      item &&
      typeof item.id === "string" &&
      (item.type === "income" || item.type === "expense") &&
      typeof item.amount === "number" &&
      Number.isFinite(item.amount) &&
      item.amount > 0 &&
      CATEGORIES.includes(item.category) &&
      typeof item.date === "string" &&
      typeof item.description === "string"
    );
  }

  function saveTransactions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch (error) {
      showToast("Could not save to browser storage.");
    }
  }

  /* ------------------------------------------------------------------------
     Core Rendering Functions
     ------------------------------------------------------------------------ */

  function renderAll() {
    renderSummaryCards();
    renderTransactionsTable();
    renderMonthlyChart();
  }

  function renderSummaryCards() {
    let totalIncome = 0;
    let totalExpenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const txn of transactions) {
      if (txn.type === "income") {
        totalIncome += txn.amount;
        incomeCount += 1;
      } else {
        totalExpenses += txn.amount;
        expenseCount += 1;
      }
    }

    const balance = totalIncome - totalExpenses;

    totalIncomeEl.textContent = formatCurrency(totalIncome);
    totalExpensesEl.textContent = formatCurrency(totalExpenses);
    netBalanceEl.textContent =
      balance < 0 ? `-${formatCurrency(Math.abs(balance))}` : formatCurrency(balance);

    incomeCountMetaEl.textContent = `${incomeCount} ${incomeCount === 1 ? "entry" : "entries"}`;
    expenseCountMetaEl.textContent = `${expenseCount} ${expenseCount === 1 ? "entry" : "entries"}`;

    netBalanceEl.classList.remove("kpi-income", "kpi-expense");
    if (balance > 0) {
      netBalanceEl.classList.add("kpi-income");
      balanceStatusMetaEl.textContent = "Surplus";
    } else if (balance < 0) {
      netBalanceEl.classList.add("kpi-expense");
      balanceStatusMetaEl.textContent = "Deficit";
    } else {
      balanceStatusMetaEl.textContent = "Balanced";
    }

    if (totalIncome > 0) {
      const savedPercent = Math.round(((totalIncome - totalExpenses) / totalIncome) * 100);
      savingsRateTextEl.textContent = `${savedPercent}% net savings rate`;
    } else {
      savingsRateTextEl.textContent = "Income minus expenses";
    }
  }

  function getFilteredTransactions() {
    const query = searchQuery.trim().toLowerCase();

    return transactions
      .filter((txn) => {
        const matchesCategory =
          selectedCategory === "All" || txn.category === selectedCategory;
        const matchesSearch =
          query === "" ||
          txn.description.toLowerCase().includes(query) ||
          txn.category.toLowerCase().includes(query);
        return matchesCategory && matchesSearch;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function renderTransactionsTable() {
    const filtered = getFilteredTransactions();
    transactionsBody.innerHTML = "";

    const totalCount = transactions.length;
    const shownCount = filtered.length;
    tableCountMetaEl.textContent =
      selectedCategory === "All" && searchQuery.trim() === ""
        ? `Showing ${shownCount} ${shownCount === 1 ? "transaction" : "transactions"}`
        : `Showing ${shownCount} of ${totalCount} transactions`;

    if (shownCount === 0) {
      tableEmptyState.hidden = false;

      if (totalCount === 0) {
        emptyStateTitle.textContent = "No transactions recorded yet";
        emptyStateDesc.textContent =
          "Use the Add Transaction form above to record income or expenses, or load the sample dataset.";
        emptyResetDemoBtn.hidden = false;
        emptyClearFilterBtn.hidden = true;
      } else {
        emptyStateTitle.textContent = "No matching transactions";
        emptyStateDesc.textContent =
          "Try switching the category filter or clearing your search query.";
        emptyResetDemoBtn.hidden = true;
        emptyClearFilterBtn.hidden = false;
      }
      return;
    }

    tableEmptyState.hidden = true;

    const fragment = document.createDocumentFragment();

    for (const txn of filtered) {
      const row = document.createElement("tr");

      // Date cell
      const dateCell = document.createElement("td");
      dateCell.className = "cell-date tabular-nums";
      dateCell.textContent = formatDisplayDate(txn.date);

      // Description cell
      const descCell = document.createElement("td");
      descCell.className = "cell-description";
      descCell.textContent = txn.description;
      descCell.title = txn.description;

      // Category cell (clean unboxed text)
      const categoryCell = document.createElement("td");
      categoryCell.className = "cell-category";
      categoryCell.textContent = txn.category;

      // Type cell (explicit text label paired with semantic color)
      const typeCell = document.createElement("td");
      typeCell.className = `cell-type ${txn.type === "income" ? "is-income" : "is-expense"}`;
      typeCell.textContent = txn.type === "income" ? "Income" : "Expense";

      // Amount cell (right-aligned tabular currency with +/- prefix)
      const amountCell = document.createElement("td");
      amountCell.className = `cell-amount text-right tabular-nums ${
        txn.type === "income" ? "is-income" : "is-expense"
      }`;
      const prefix = txn.type === "income" ? "+" : "-";
      amountCell.textContent = `${prefix}${formatCurrency(txn.amount)}`;

      // Delete action cell
      const actionCell = document.createElement("td");
      actionCell.className = "text-right";
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "delete-btn";
      deleteBtn.textContent = "Delete";
      deleteBtn.setAttribute("aria-label", `Delete transaction ${txn.description}`);
      deleteBtn.addEventListener("click", () => deleteTransaction(txn.id));
      actionCell.appendChild(deleteBtn);

      row.appendChild(dateCell);
      row.appendChild(descCell);
      row.appendChild(categoryCell);
      row.appendChild(typeCell);
      row.appendChild(amountCell);
      row.appendChild(actionCell);

      fragment.appendChild(row);
    }

    transactionsBody.appendChild(fragment);
  }

  /* ------------------------------------------------------------------------
     Monthly Expense Bar Chart (Pure HTML5 Canvas)
     ------------------------------------------------------------------------ */

  function getMonthlyExpenseSeries() {
    const expenseTxns = transactions.filter((txn) => txn.type === "expense");

    if (expenseTxns.length === 0) {
      return [];
    }

    // Group expenses by YYYY-MM
    const monthlyMap = new Map();
    for (const txn of expenseTxns) {
      const monthKey = txn.date.slice(0, 7);
      const existing = monthlyMap.get(monthKey) || { total: 0, count: 0 };
      existing.total += txn.amount;
      existing.count += 1;
      monthlyMap.set(monthKey, existing);
    }

    // Build a continuous 6-month window ending at the latest recorded expense month
    const sortedKeys = Array.from(monthlyMap.keys()).sort();
    const latestKey = sortedKeys[sortedKeys.length - 1];
    const [latestYear, latestMonth] = latestKey.split("-").map(Number);

    const series = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(latestYear, latestMonth - 1 - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const stats = monthlyMap.get(key) || { total: 0, count: 0 };
      series.push({
        key,
        label: formatMonthLabel(key),
        total: stats.total,
        count: stats.count,
      });
    }

    return series;
  }

  function updateChartInsights(series) {
    const expenseTxns = transactions.filter((txn) => txn.type === "expense");

    if (expenseTxns.length === 0) {
      chartHighlightStat.textContent = "Peak month: —";
      topCategoryValue.textContent = "—";
      avgMonthlySpend.textContent = formatCurrency(0);
      return;
    }

    // Peak month in series
    let peak = series[0];
    let seriesSum = 0;
    let activeMonths = 0;
    for (const item of series) {
      seriesSum += item.total;
      if (item.total > 0) activeMonths += 1;
      if (item.total > peak.total) peak = item;
    }

    chartHighlightStat.textContent = `Peak: ${peak.label} (${formatCurrency(peak.total)})`;
    avgMonthlySpend.textContent = formatCurrency(
      activeMonths > 0 ? seriesSum / activeMonths : 0
    );

    // Top expense category overall
    const categoryTotals = new Map();
    for (const txn of expenseTxns) {
      categoryTotals.set(
        txn.category,
        (categoryTotals.get(txn.category) || 0) + txn.amount
      );
    }

    let topCat = "";
    let topVal = 0;
    for (const [cat, total] of categoryTotals.entries()) {
      if (total > topVal) {
        topVal = total;
        topCat = cat;
      }
    }

    topCategoryValue.textContent = topCat ? `${topCat} (${formatCurrency(topVal)})` : "—";
  }

  function renderMonthlyChart() {
    const series = getMonthlyExpenseSeries();
    updateChartInsights(series);

    const ctx = expenseChartCanvas.getContext("2d");
    if (!ctx) return;

    if (series.length === 0) {
      chartEmptyState.hidden = false;
      chartTooltip.hidden = true;
      chartBarHitboxes = [];
      ctx.clearRect(0, 0, expenseChartCanvas.width, expenseChartCanvas.height);
      return;
    }

    chartEmptyState.hidden = true;

    const dpr = window.devicePixelRatio || 1;
    const width = chartContainer.clientWidth;
    const height = 250;

    expenseChartCanvas.width = Math.floor(width * dpr);
    expenseChartCanvas.height = Math.floor(height * dpr);
    expenseChartCanvas.style.width = `${width}px`;
    expenseChartCanvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const padTop = 18;
    const padRight = 14;
    const padBottom = 34;
    const padLeft = 58;

    const plotWidth = Math.max(width - padLeft - padRight, 60);
    const plotHeight = Math.max(height - padTop - padBottom, 60);

    const maxExpense = Math.max(...series.map((s) => s.total), 100);
    // Round ceiling up to a clean step for neat Y-axis labels
    const yMax = Math.ceil((maxExpense * 1.15) / 50) * 50;

    // Draw 4 horizontal gridlines and Y-axis currency ticks
    const gridSteps = 4;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let i = 0; i <= gridSteps; i++) {
      const ratio = i / gridSteps;
      const y = padTop + plotHeight - ratio * plotHeight;
      const tickValue = Math.round(yMax * ratio);

      ctx.strokeStyle = i === 0 ? "#cbd5e1" : "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, Math.round(y) + 0.5);
      ctx.lineTo(width - padRight, Math.round(y) + 0.5);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.fillText(`$${tickValue}`, padLeft - 10, y);
    }

    // Calculate bar dimensions and store hitboxes for hover tooltips
    chartBarHitboxes = [];
    const slotWidth = plotWidth / series.length;
    const barWidth = Math.min(Math.max(slotWidth * 0.52, 22), 54);

    series.forEach((item, index) => {
      const centerX = padLeft + slotWidth * index + slotWidth / 2;
      const barX = centerX - barWidth / 2;
      const barHeight = item.total > 0 ? Math.max((item.total / yMax) * plotHeight, 4) : 0;
      const barY = padTop + plotHeight - barHeight;

      chartBarHitboxes.push({
        index,
        x: barX,
        y: barY,
        width: barWidth,
        height: barHeight,
        centerX,
        item,
      });

      if (barHeight > 0) {
        const isHovered = index === hoveredBarIndex;
        ctx.fillStyle = isHovered ? "#115e59" : "#0f766e";
        drawRoundedTopRect(ctx, barX, barY, barWidth, barHeight, 6);
      }

      // Draw month label below X-axis
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = index === hoveredBarIndex ? "#0f172a" : "#475569";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(item.label, centerX, padTop + plotHeight + 10);
    });
  }

  function drawRoundedTopRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height);
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
    ctx.fill();
  }

  function handleChartPointerMove(event) {
    if (chartBarHitboxes.length === 0) return;

    const rect = expenseChartCanvas.getBoundingClientRect();
    const pointerX = event.clientX - rect.left;
    const pointerY = event.clientY - rect.top;

    let foundIndex = -1;
    for (const box of chartBarHitboxes) {
      if (
        pointerX >= box.x - 6 &&
        pointerX <= box.x + box.width + 6 &&
        pointerY >= 0 &&
        pointerY <= rect.height
      ) {
        foundIndex = box.index;
        break;
      }
    }

    if (foundIndex !== hoveredBarIndex) {
      hoveredBarIndex = foundIndex;
      renderMonthlyChart();
    }

    if (foundIndex !== -1) {
      const target = chartBarHitboxes[foundIndex];
      const countText = `${target.item.count} ${
        target.item.count === 1 ? "expense" : "expenses"
      }`;
      chartTooltip.textContent = `${target.item.label}: ${formatCurrency(
        target.item.total
      )} (${countText})`;
      chartTooltip.style.left = `${target.centerX}px`;
      chartTooltip.style.top = `${Math.max(target.y - 10, 36)}px`;
      chartTooltip.hidden = false;
    } else {
      chartTooltip.hidden = true;
    }
  }

  function handleChartPointerLeave() {
    if (hoveredBarIndex !== -1) {
      hoveredBarIndex = -1;
      renderMonthlyChart();
    }
    chartTooltip.hidden = true;
  }

  /* ------------------------------------------------------------------------
     Transaction Mutations (Add, Delete, Reset Demo, Clear All)
     ------------------------------------------------------------------------ */

  function setTransactionType(type) {
    currentType = type;

    if (type === "income") {
      typeIncomeBtn.classList.add("active");
      typeIncomeBtn.setAttribute("aria-pressed", "true");
      typeExpenseBtn.classList.remove("active");
      typeExpenseBtn.setAttribute("aria-pressed", "false");
      if (categoryInput.value === "Food") {
        categoryInput.value = "Salary";
      }
    } else {
      typeExpenseBtn.classList.add("active");
      typeExpenseBtn.setAttribute("aria-pressed", "true");
      typeIncomeBtn.classList.remove("active");
      typeIncomeBtn.setAttribute("aria-pressed", "false");
      if (categoryInput.value === "Salary") {
        categoryInput.value = "Food";
      }
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    formErrorEl.hidden = true;

    const amount = Number.parseFloat(amountInput.value);
    const date = dateInput.value;
    const category = categoryInput.value;
    const description = descriptionInput.value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      showFormError("Please enter a valid amount greater than $0.00.");
      amountInput.focus();
      return;
    }

    if (!date) {
      showFormError("Please choose a valid transaction date.");
      dateInput.focus();
      return;
    }

    if (!CATEGORIES.includes(category)) {
      showFormError("Please select a valid category.");
      categoryInput.focus();
      return;
    }

    if (description.length === 0) {
      showFormError("Please enter a short description for this transaction.");
      descriptionInput.focus();
      return;
    }

    const newTransaction = {
      id: generateId(),
      type: currentType,
      amount: Math.round(amount * 100) / 100,
      category,
      date,
      description,
    };

    transactions.unshift(newTransaction);
    saveTransactions();
    renderAll();

    // Reset form inputs while keeping today's date ready for the next entry
    amountInput.value = "";
    descriptionInput.value = "";
    dateInput.value = getTodayISO();

    showToast(
      `Added ${currentType === "income" ? "income" : "expense"}: ${formatCurrency(
        newTransaction.amount
      )}`
    );
  }

  function showFormError(message) {
    formErrorEl.textContent = message;
    formErrorEl.hidden = false;
  }

  function deleteTransaction(id) {
    const index = transactions.findIndex((txn) => txn.id === id);
    if (index === -1) return;

    const removed = transactions[index];
    transactions.splice(index, 1);
    saveTransactions();
    renderAll();
    showToast(`Deleted "${removed.description}".`);
  }

  function resetDemoData() {
    confirmBanner.hidden = true;
    transactions = createSampleTransactions();
    selectedCategory = "All";
    searchQuery = "";
    searchInput.value = "";
    syncCategoryFilterUI();
    saveTransactions();
    renderAll();
    closeMobileSidebar();
    showToast("Sample demo transactions restored.");
  }

  function requestClearAll() {
    confirmBanner.hidden = false;
    closeMobileSidebar();
    confirmClearBtn.focus();
  }

  function confirmClearAll() {
    transactions = [];
    selectedCategory = "All";
    searchQuery = "";
    searchInput.value = "";
    syncCategoryFilterUI();
    saveTransactions();
    renderAll();
    confirmBanner.hidden = true;
    showToast("All transactions cleared.");
  }

  function cancelClearAll() {
    confirmBanner.hidden = true;
  }

  /* ------------------------------------------------------------------------
     Category Filter & Sidebar Navigation
     ------------------------------------------------------------------------ */

  function syncCategoryFilterUI() {
    categoryFilterSelect.value = selectedCategory;
    const tabs = categoryFilterBar.querySelectorAll(".filter-tab");
    tabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.category === selectedCategory);
    });
  }

  function setCategoryFilter(category) {
    selectedCategory = category;
    syncCategoryFilterUI();
    renderTransactionsTable();
  }

  function openMobileSidebar() {
    sidebar.classList.add("open");
    sidebarBackdrop.classList.add("open");
  }

  function closeMobileSidebar() {
    sidebar.classList.remove("open");
    sidebarBackdrop.classList.remove("open");
  }

  function handleNavClick(button) {
    navLinks.forEach((link) => link.classList.remove("active"));
    button.classList.add("active");

    const targetId = button.dataset.nav;
    const targetSection = document.getElementById(targetId);

    closeMobileSidebar();

    if (targetSection) {
      targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
      if (targetId === "add-transaction") {
        setTimeout(() => amountInput.focus(), 200);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Event Listeners & Initialization
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Sidebar drawer controls
    openSidebarBtn.addEventListener("click", openMobileSidebar);
    closeSidebarBtn.addEventListener("click", closeMobileSidebar);
    sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMobileSidebar();
        confirmBanner.hidden = true;
      }
    });

    navLinks.forEach((link) => {
      link.addEventListener("click", () => handleNavClick(link));
    });

    // Quick Add CTA in top bar
    quickAddBtn.addEventListener("click", () => {
      const formSection = document.getElementById("add-transaction");
      formSection.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => amountInput.focus(), 180);
    });

    // Data controls
    resetDemoBtn.addEventListener("click", resetDemoData);
    emptyResetDemoBtn.addEventListener("click", resetDemoData);
    clearAllBtn.addEventListener("click", requestClearAll);
    confirmClearBtn.addEventListener("click", confirmClearAll);
    cancelClearBtn.addEventListener("click", cancelClearAll);

    // Transaction form
    typeExpenseBtn.addEventListener("click", () => setTransactionType("expense"));
    typeIncomeBtn.addEventListener("click", () => setTransactionType("income"));
    transactionForm.addEventListener("submit", handleFormSubmit);

    // Clear inline error when user edits inputs
    [amountInput, dateInput, categoryInput, descriptionInput].forEach((input) => {
      input.addEventListener("input", () => {
        formErrorEl.hidden = true;
      });
    });

    // Search & category filtering
    searchInput.addEventListener("input", (event) => {
      searchQuery = event.target.value;
      renderTransactionsTable();
    });

    categoryFilterSelect.addEventListener("change", (event) => {
      setCategoryFilter(event.target.value);
    });

    categoryFilterBar.addEventListener("click", (event) => {
      const button = event.target.closest(".filter-tab");
      if (!button) return;
      setCategoryFilter(button.dataset.category);
    });

    emptyClearFilterBtn.addEventListener("click", () => {
      searchQuery = "";
      searchInput.value = "";
      setCategoryFilter("All");
    });

    // Chart hover interactions & responsive resize
    expenseChartCanvas.addEventListener("mousemove", handleChartPointerMove);
    expenseChartCanvas.addEventListener("mouseleave", handleChartPointerLeave);

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderMonthlyChart, 100);
    });
  }

  function init() {
    dateInput.value = getTodayISO();
    setTransactionType("expense");
    loadTransactions();
    bindEvents();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();