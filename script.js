const STORAGE_KEYS = {
  theme: 'payslip-theme',
  records: 'payslip-records',
  employees: 'payslip-employees',
  departments: 'payslip-departments',
  attendance: 'payslip-attendance',
  draft: 'payslip-draft'
};

let records = [];
let employees = [];
let departments = [];
let attendanceRecords = [];
let employeeFormMode = 'add';
let employeeEditId = null;
let currentSort = { key: 'id', direction: 'asc' };
let currentAttendanceEmployee = '';
let currentAttendanceMonth = new Date().getMonth();
let currentAttendanceYear = new Date().getFullYear();
let selectedAttendanceDate = '';
let currentOtp = '';
let otpChannel = '';
let contactVerified = false;

window.addEventListener('DOMContentLoaded', () => {
  initializeTheme();
  initializePage();
  bindFormAutoSave();
  bindEmployeeIdLookup();
  restoreDraft();
  setCurrentPeriodDefaults();
  loadRecords();
  loadEmployees();
  loadDepartments();
  loadAttendanceData();
  calcTotals();
  attachEmployeeSorting();
  updatePayrollDashboard();
});

function initializeTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  const theme = savedTheme || 'dark';

  document.body.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  updateThemeUI();
}

function updateThemeUI() {
  const isDark = document.body.dataset.theme === 'dark';
  const themeLabel = document.getElementById('themeLabel');
  const themeIcon = document.getElementById('themeIcon');

  if (themeLabel) {
    themeLabel.textContent = isDark ? 'Light Mode' : 'Dark Mode';
  }

  if (themeIcon) {
    themeIcon.innerHTML = isDark
      ? '<path d="M10 2.5a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0V3.25A.75.75 0 0110 2.5zm0 11a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 13.5zM3.25 9.25a.75.75 0 100 1.5h1.5a.75.75 0 100-1.5h-1.5zm11 0a.75.75 0 100 1.5h1.5a.75.75 0 100-1.5h-1.5zM4.47 4.47a.75.75 0 011.06 0l1.06 1.06a.75.75 0 01-1.06 1.06L4.47 5.53a.75.75 0 010-1.06zm8.94 8.94a.75.75 0 011.06 0l1.06 1.06a.75.75 0 01-1.06 1.06l-1.06-1.06a.75.75 0 010-1.06zm-8.94 0a.75.75 0 011.06 1.06l-1.06 1.06a.75.75 0 01-1.06-1.06l1.06-1.06zm8.94-8.94a.75.75 0 011.06 1.06l-1.06 1.06a.75.75 0 01-1.06-1.06l1.06-1.06zM10 5.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9z" fill="currentColor"/>'
      : '<path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/>';
  }
}

function toggleTheme() {
  const nextTheme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
  document.body.dataset.theme = nextTheme;
  document.documentElement.style.colorScheme = nextTheme;
  localStorage.setItem(STORAGE_KEYS.theme, nextTheme);
  updateThemeUI();
}

function initializePage() {
  const generatorLink = document.querySelector('[data-page="generator"]');
  if (generatorLink) {
    showPage('generator', generatorLink);
  }

  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    document.addEventListener('click', (event) => {
      if (window.innerWidth <= 900 && sidebar.classList.contains('open') && !sidebar.contains(event.target) && !event.target.closest('.menu-toggle')) {
        sidebar.classList.remove('open');
      }
    });
  }
}

function showPage(page, trigger) {
  document.querySelectorAll('.page').forEach((section) => {
    section.classList.remove('active');
  });

  document.querySelectorAll('.nav-item').forEach((link) => {
    link.classList.remove('active');
  });

  const targetPage = document.getElementById(`page-${page}`);
  if (targetPage) {
    targetPage.classList.add('active');
  }

  if (trigger) {
    trigger.classList.add('active');
  }

  const pageTitle = document.getElementById('pageTitle');
  if (pageTitle) {
    if (page === 'records') {
      pageTitle.textContent = 'Saved Records';
    } else if (page === 'employees') {
      pageTitle.textContent = 'Employee Management';
    } else if (page === 'attendance') {
      pageTitle.textContent = 'Attendance Management';
    } else if (page === 'dashboard') {
      pageTitle.textContent = 'Payroll Dashboard';
    } else {
      pageTitle.textContent = 'Generate Salary Slip';
    }
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.classList.toggle('open');
  }
}

function bindEmployeeIdLookup() {
  const empIdInput = document.getElementById('empId');
  if (empIdInput) {
    empIdInput.addEventListener('input', syncEmployeeDetailsFromId);
    empIdInput.addEventListener('change', syncEmployeeDetailsFromId);
  }
}

function resetContactVerification() {
  currentOtp = '';
  otpChannel = '';
  contactVerified = false;
  const otpInput = document.getElementById('otpCode');
  const otpHint = document.getElementById('otpHint');
  const fallbackButton = document.getElementById('otpFallbackButton');
  if (otpInput) otpInput.value = '';
  if (otpHint) otpHint.textContent = 'A 6-digit OTP will be sent to the saved phone number or email.';
  if (fallbackButton) fallbackButton.style.display = 'none';
  toggleProtectedSections(false);
}

function syncEmployeeDetailsFromId() {
  const empIdInput = document.getElementById('empId');
  const empNameInput = document.getElementById('empName');
  const departmentInput = document.getElementById('department');
  const designationInput = document.getElementById('designation');

  if (!empIdInput || !empNameInput) return;

  const enteredId = empIdInput.value.trim().toUpperCase();
  if (!enteredId) return;

  const matchedEmployee = employees.find((employee) => employee.id?.toUpperCase() === enteredId);
  if (!matchedEmployee) return;

  if (!empNameInput.value.trim() || empNameInput.value.trim().toLowerCase() === 'employee name') {
    empNameInput.value = matchedEmployee.name || '';
  }

  if (departmentInput && !departmentInput.value.trim() && matchedEmployee.department) {
    departmentInput.value = matchedEmployee.department;
  }

  if (designationInput && !designationInput.value.trim() && matchedEmployee.position) {
    designationInput.value = matchedEmployee.position;
  }

  resetContactVerification();
  const hint = document.getElementById('otpHint');
  if (hint) {
    const phone = matchedEmployee.phone?.trim();
    const email = matchedEmployee.email?.trim();
    if (phone) {
      hint.textContent = `A 6-digit OTP will be sent to the saved phone number ending in ${phone.slice(-4)}.`;
    } else if (email) {
      hint.textContent = `A 6-digit OTP will be sent to ${email}.`;
    } else {
      hint.textContent = 'No contact details are available for this employee.';
    }
  }

  persistDraft();
}

function bindFormAutoSave() {
  document.querySelectorAll('#page-generator input, #page-generator select').forEach((field) => {
    if (field.type === 'file') return;
    field.addEventListener('input', persistDraft);
    field.addEventListener('change', persistDraft);
    field.addEventListener('keydown', handleFieldKeydown);
  });
}

function handleFieldKeydown(event) {
  if (event.key !== 'Enter') return;
  const fields = Array.from(document.querySelectorAll('#page-generator input:not([type="file"]), #page-generator select'));
  const currentIndex = fields.indexOf(event.target);
  if (currentIndex === -1) return;
  const nextField = fields[currentIndex + 1];
  if (nextField) {
    event.preventDefault();
    nextField.focus();
  }
}

function updateDraftStatus(message) {
  const draftStatus = document.getElementById('draftStatus');
  if (draftStatus) {
    draftStatus.textContent = message;
  }
}

function getMatchedEmployeeFromForm() {
  const empId = getInputValue('empId').toUpperCase();
  const empName = getInputValue('empName').toLowerCase();

  return employees.find((employee) => {
    const employeeId = employee.id?.toUpperCase() || '';
    const employeeName = employee.name?.toLowerCase() || '';
    return employeeId === empId || employeeName === empName;
  });
}

function sendOtpToContact(useEmailFallback = false) {
  const matchedEmployee = getMatchedEmployeeFromForm();
  if (!matchedEmployee) {
    showToast('Please select a saved employee first', 'error');
    return;
  }

  const phone = matchedEmployee.phone?.trim();
  const email = matchedEmployee.email?.trim();
  const target = useEmailFallback
    ? (email ? { type: 'email', value: email } : null)
    : (phone ? { type: 'phone', value: phone } : (email ? { type: 'email', value: email } : null));

  if (!target) {
    showToast('No phone or email is available for this employee', 'error');
    return;
  }

  currentOtp = String(Math.floor(100000 + Math.random() * 900000));
  otpChannel = target.type;
  contactVerified = false;

  const fallbackButton = document.getElementById('otpFallbackButton');
  if (fallbackButton) {
    fallbackButton.style.display = target.type === 'phone' && email ? 'inline-flex' : 'none';
  }

  const otpHint = document.getElementById('otpHint');
  if (otpHint) {
    const label = target.type === 'phone'
      ? `OTP sent to ${target.value}`
      : `OTP sent to ${target.value}`;
    otpHint.textContent = label;
  }

  showToast(`OTP sent to ${target.type === 'phone' ? 'phone' : 'email'}`);
}

function toggleProtectedSections(show) {
  ['earningsCard', 'deductionsCard', 'summaryCard'].forEach((id) => {
    const element = document.getElementById(id);
    if (element) element.style.display = show ? '' : 'none';
  });

  const previewPlaceholder = document.getElementById('previewPlaceholder');
  const previewGate = document.getElementById('previewGate');
  const previewActions = document.getElementById('previewActions');
  if (previewPlaceholder) {
    previewPlaceholder.style.display = show ? 'none' : 'flex';
  }
  if (previewGate) {
    previewGate.style.display = show ? 'none' : 'block';
  }
  if (previewActions) {
    previewActions.style.display = show ? 'flex' : 'none';
  }
}

function verifyOtp() {
  const otpInput = document.getElementById('otpCode');
  if (!otpInput) return;

  if (!currentOtp) {
    showToast('Please send an OTP first', 'error');
    return;
  }

  if (otpInput.value.trim() === currentOtp) {
    contactVerified = true;
    const otpHint = document.getElementById('otpHint');
    if (otpHint) {
      otpHint.textContent = `Verified via ${otpChannel === 'phone' ? 'phone' : 'email'}.`;
    }
    toggleProtectedSections(true);
    showToast('Contact verified successfully');
  } else {
    showToast('The OTP entered is incorrect', 'error');
  }
}

function collectFormData() {
  const data = {};
  document.querySelectorAll('#page-generator input, #page-generator select').forEach((field) => {
    if (field.type === 'file' || field.type === 'button') return;
    data[field.id] = field.value;
  });
  const logoPreview = document.getElementById('logoPreview')?.querySelector('img')?.src || '';
  data.logoPreview = logoPreview;
  return data;
}

function persistDraft() {
  clearFieldErrors();
  localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(collectFormData()));
  updateDraftStatus('Draft saved automatically');
}

function restoreDraft() {
  const storedDraft = localStorage.getItem(STORAGE_KEYS.draft);
  if (!storedDraft) return;

  try {
    const draft = JSON.parse(storedDraft);
    Object.entries(draft).forEach(([id, value]) => {
      if (id === 'logoPreview') return;
      const field = document.getElementById(id);
      if (field) {
        field.value = value || '';
      }
    });

    const preview = document.getElementById('logoPreview');
    if (preview && draft.logoPreview) {
      preview.innerHTML = `<img src="${draft.logoPreview}" alt="Company logo">`;
    }

    calcTotals();
  } catch (error) {
    console.error('Unable to restore draft', error);
  }
}

function setCurrentPeriodDefaults() {
  const payMonthInput = document.getElementById('payMonth');
  const payYearInput = document.getElementById('payYear');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const today = new Date();

  if (payMonthInput && !payMonthInput.value) {
    payMonthInput.value = months[today.getMonth()];
  }
  if (payYearInput && !payYearInput.value) {
    payYearInput.value = today.getFullYear();
  }

  persistDraft();
}

function clearFieldErrors() {
  document.querySelectorAll('.field-error').forEach((field) => field.classList.remove('field-error'));
}

function validateRequiredFields() {
  clearFieldErrors();
  const requiredIds = ['companyName', 'empName', 'empId', 'designation', 'payMonth', 'payYear'];
  const missing = requiredIds.filter((id) => !getInputValue(id));

  missing.forEach((id) => {
    document.getElementById(id)?.classList.add('field-error');
  });

  if (missing.length) {
    showToast('Please complete the required fields before generating or saving', 'error');
    document.getElementById(missing[0])?.focus();
    return false;
  }

  return true;
}

function focusFirstEmptyField() {
  const requiredIds = ['companyName', 'empName', 'empId', 'designation', 'payMonth', 'payYear'];
  const targetId = requiredIds.find((id) => !getInputValue(id));
  if (targetId) {
    document.getElementById(targetId)?.focus();
  }
}

function quickPreview() {
  if (!validateRequiredFields()) {
    focusFirstEmptyField();
    return;
  }
  generateSlip();
}

function fillSampleData() {
  const sampleData = {
    companyName: 'Acme Corp Pvt. Ltd.',
    companyAddress: '123 MG Road, Bengaluru, KA 560001',
    empName: 'Riya Sharma',
    empId: 'EMP-2024-042',
    designation: 'Senior Software Engineer',
    department: 'Engineering',
    doj: '2023-06-15',
    panNo: 'ABCDE1234F',
    payMonth: 'July',
    payYear: '2026',
    basicSalary: '85000',
    hra: '20000',
    conveyance: '2500',
    medical: '2000',
    special: '10000',
    bonus: '5000',
    overtime: '3000',
    otherEarnings: '1500',
    pf: '7000',
    profTax: '200',
    tds: '8000',
    loanDeduct: '1500',
    otherDeduct: '1000'
  };

  applyFormData(sampleData);
  persistDraft();
  generateSlip();
  showToast('Sample salary slip loaded');
}

function applyFormData(values) {
  Object.entries(values || {}).forEach(([id, value]) => {
    const field = document.getElementById(id);
    if (!field) return;
    if (field.tagName === 'SELECT' || field.type === 'text' || field.type === 'number' || field.type === 'date' || field.type === 'email') {
      field.value = value ?? '';
    }
  });

  const preview = document.getElementById('logoPreview');
  if (preview && values?.logoPreview) {
    preview.innerHTML = `<img src="${values.logoPreview}" alt="Company logo">`;
  }

  syncEmployeeDetailsFromId();
  calcTotals();
}

function getInputValue(id) {
  const element = document.getElementById(id);
  return element ? element.value.trim() : '';
}

function getNumericValue(id) {
  const element = document.getElementById(id);
  return Number(element?.value || 0);
}

function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(value || 0);
}

function calcTotals() {
  const earnings = [
    'basicSalary', 'hra', 'conveyance', 'medical', 'special', 'bonus', 'overtime', 'otherEarnings'
  ].reduce((sum, id) => sum + getNumericValue(id), 0);

  const deductions = [
    'pf', 'profTax', 'tds', 'loanDeduct', 'otherDeduct'
  ].reduce((sum, id) => sum + getNumericValue(id), 0);

  const net = earnings - deductions;

  document.getElementById('totalEarningsDisplay').textContent = formatCurrency(earnings);
  document.getElementById('totalDeductionsDisplay').textContent = formatCurrency(deductions);
  document.getElementById('grossDisplay').textContent = formatCurrency(earnings);
  document.getElementById('deductSummary').textContent = formatCurrency(deductions);
  document.getElementById('netDisplay').textContent = formatCurrency(net);
  document.getElementById('netWords').textContent = `${toWords(net)} rupees only`;
}

function updateWorkflowStatus() {
  const workflowStatus = document.getElementById('workflowStatus');
  if (!workflowStatus) return;

  const requiredIds = ['companyName', 'empName', 'empId', 'designation', 'payMonth', 'payYear'];
  const completed = requiredIds.filter((id) => getInputValue(id)).length;
  const matchedEmployee = getMatchedEmployeeFromForm();
  const contactNeeded = matchedEmployee && (matchedEmployee.phone || matchedEmployee.email);

  document.querySelectorAll('.workflow-step').forEach((step, index) => {
    step.classList.toggle('active', index + 1 <= (completed >= requiredIds.length ? 3 : completed > 0 ? 2 : 1));
  });

  if (completed === requiredIds.length) {
    workflowStatus.textContent = contactNeeded && !contactVerified
      ? 'Great progress. Verify the employee contact before previewing or saving.'
      : 'All required details are in place. You can preview or save the slip now.';
  } else if (completed > 0) {
    workflowStatus.textContent = `${completed}/${requiredIds.length} required fields completed. Fill the remaining details to continue.`;
  } else {
    workflowStatus.textContent = 'Start by filling the required fields to build the salary slip.';
  }

}

function liveUpdate() {
  calcTotals();
  updateWorkflowStatus();
  const slipDocument = document.getElementById('slipDocument');
  const previewPlaceholder = document.getElementById('previewPlaceholder');

  if (slipDocument && slipDocument.style.display === 'block' && previewPlaceholder) {
    generateSlip();
  }
}

function resetForm() {
  const fields = document.querySelectorAll('#page-generator input, #page-generator select');
  fields.forEach((field) => {
    if (field.type === 'file') return;
    if (field.type === 'date') {
      field.value = '';
    } else if (field.type === 'number' || field.type === 'text' || field.tagName === 'SELECT') {
      field.value = '';
    }
  });

  const logoPreview = document.getElementById('logoPreview');
  if (logoPreview) {
    logoPreview.innerHTML = '<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="8" fill="#EFF6FF"/><path d="M12 28l6-8 4 5 3-4 5 7H12z" fill="#BFDBFE"/><circle cx="26" cy="16" r="3" fill="#93C5FD"/></svg>';
  }

  const slipDocument = document.getElementById('slipDocument');
  const previewPlaceholder = document.getElementById('previewPlaceholder');
  const previewActions = document.getElementById('previewActions');
  const logoUpload = document.getElementById('logoUpload');
  const previewGate = document.getElementById('previewGate');

  if (slipDocument) {
    slipDocument.style.display = 'none';
    slipDocument.innerHTML = '';
  }
  if (previewPlaceholder) {
    previewPlaceholder.style.display = 'flex';
  }
  if (previewActions) {
    previewActions.style.display = 'none';
  }
  if (previewGate) {
    previewGate.style.display = 'block';
  }
  if (logoUpload) {
    logoUpload.value = '';
  }

  setCurrentPeriodDefaults();
  clearFieldErrors();
  resetContactVerification();
  persistDraft();
  updateWorkflowStatus();
  calcTotals();
  showToast('Form reset successfully');
}

function handleLogoUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  if (file.size > 2 * 1024 * 1024) {
    showToast('Please upload an image smaller than 2MB');
    return;
  }

  const reader = new FileReader();
  reader.onload = function () {
    const preview = document.getElementById('logoPreview');
    if (preview) {
      preview.innerHTML = `<img src="${reader.result}" alt="Company logo">`;
    }
    persistDraft();
  };
  reader.readAsDataURL(file);
}

function generateSlip() {
  if (!validateRequiredFields()) {
    focusFirstEmptyField();
    return;
  }

  const matchedEmployee = getMatchedEmployeeFromForm();
  if (matchedEmployee && !contactVerified && (matchedEmployee.phone || matchedEmployee.email)) {
    showToast('Please verify the employee contact OTP first', 'error');
    document.getElementById('otpCode')?.focus();
    return;
  }

  const slipDocument = document.getElementById('slipDocument');
  const previewPlaceholder = document.getElementById('previewPlaceholder');
  const previewActions = document.getElementById('previewActions');

  if (!slipDocument || !previewPlaceholder || !previewActions) return;

  slipDocument.innerHTML = buildSlipMarkup();
  slipDocument.style.display = 'block';
  previewPlaceholder.style.display = 'none';
  previewActions.style.display = 'flex';
  document.getElementById('previewPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function buildSlipMarkup() {
  const companyName = getInputValue('companyName') || 'Company Name';
  const companyAddress = getInputValue('companyAddress') || 'Company Address';
  const empName = getInputValue('empName') || 'Employee Name';
  const empId = getInputValue('empId') || 'EMP-000';
  const designation = getInputValue('designation') || 'Designation';
  const department = getInputValue('department') || 'Department';
  const doj = getInputValue('doj') || 'N/A';
  const panNo = getInputValue('panNo') || 'N/A';
  const payMonth = getInputValue('payMonth') || 'Month';
  const payYear = getInputValue('payYear') || 'Year';

  const earnings = [
    ['Basic Salary', getNumericValue('basicSalary')],
    ['HRA', getNumericValue('hra')],
    ['Conveyance Allowance', getNumericValue('conveyance')],
    ['Medical Allowance', getNumericValue('medical')],
    ['Special Allowance', getNumericValue('special')],
    ['Bonus', getNumericValue('bonus')],
    ['Overtime Pay', getNumericValue('overtime')],
    ['Other Earnings', getNumericValue('otherEarnings')]
  ];

  const deductions = [
    ['Provident Fund (PF)', getNumericValue('pf')],
    ['Professional Tax', getNumericValue('profTax')],
    ['Income Tax (TDS)', getNumericValue('tds')],
    ['Loan Deduction', getNumericValue('loanDeduct')],
    ['Other Deductions', getNumericValue('otherDeduct')]
  ];

  const totalEarnings = earnings.reduce((sum, item) => sum + item[1], 0);
  const totalDeductions = deductions.reduce((sum, item) => sum + item[1], 0);
  const netPay = totalEarnings - totalDeductions;

  const earningsRows = earnings.map(([label, amount]) => `
    <tr>
      <td>${label}</td>
      <td>${formatCurrency(amount)}</td>
    </tr>
  `).join('');

  const deductionRows = deductions.map(([label, amount]) => `
    <tr>
      <td>${label}</td>
      <td>${formatCurrency(amount)}</td>
    </tr>
  `).join('');

  const logoHtml = document.getElementById('logoPreview')?.querySelector('img')
    ? '<img src="' + document.getElementById('logoPreview').querySelector('img').src + '" alt="Logo">'
    : '';

  return `
    <section class="slip-wrap" id="printAreaContent">
      <div class="slip-top">
        <div class="slip-company-info">
          <div class="slip-company-name">${companyName}</div>
          <div class="slip-company-addr">${companyAddress}</div>
        </div>
        <div class="slip-logo-wrap">${logoHtml}</div>
      </div>
      <div class="slip-title-bar">
        <div class="slip-title-text">Salary Slip</div>
        <div class="slip-number">${payMonth} ${payYear}</div>
      </div>
      <div class="slip-meta">
        <div class="slip-meta-item">
          <div class="slip-meta-label">Employee</div>
          <div class="slip-meta-value">${empName}</div>
        </div>
        <div class="slip-meta-item">
          <div class="slip-meta-label">Employee ID</div>
          <div class="slip-meta-value">${empId}</div>
        </div>
        <div class="slip-meta-item">
          <div class="slip-meta-label">Designation</div>
          <div class="slip-meta-value">${designation}</div>
        </div>
        <div class="slip-meta-item">
          <div class="slip-meta-label">Department</div>
          <div class="slip-meta-value">${department}</div>
        </div>
        <div class="slip-meta-item">
          <div class="slip-meta-label">Date of Joining</div>
          <div class="slip-meta-value">${doj || 'N/A'}</div>
        </div>
        <div class="slip-meta-item">
          <div class="slip-meta-label">PAN</div>
          <div class="slip-meta-value">${panNo}</div>
        </div>
      </div>
      <div class="slip-tables">
        <div class="slip-table-section">
          <div class="slip-table-title earn">Earnings</div>
          <table class="slip-table">
            <tbody>
              ${earningsRows}
              <tr class="slip-subtotal">
                <td>Total Earnings</td>
                <td>${formatCurrency(totalEarnings)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="slip-table-section">
          <div class="slip-table-title deduct">Deductions</div>
          <table class="slip-table">
            <tbody>
              ${deductionRows}
              <tr class="slip-subtotal">
                <td>Total Deductions</td>
                <td>${formatCurrency(totalDeductions)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="slip-net-bar">
        <span class="slip-net-label">Net Pay</span>
        <span class="slip-net-amount">${formatCurrency(netPay)}</span>
      </div>
      <div class="slip-net-words">${toWords(netPay)} rupees only</div>
      <div class="slip-footer">
        <div class="slip-sig">
          <div>
            <div class="slip-sig-line"></div>
            <div class="slip-sig-label">Employee Signature</div>
          </div>
        </div>
        <div class="slip-sig">
          <div>
            <div class="slip-sig-line"></div>
            <div class="slip-sig-label">Authorised Signature</div>
          </div>
        </div>
        <div class="slip-disclaimer">This is a computer-generated salary slip and does not require a physical signature.</div>
      </div>
    </section>
  `;
}

function saveRecord() {
  if (!validateRequiredFields()) return;

  const matchedEmployee = getMatchedEmployeeFromForm();
  if (!matchedEmployee && !getInputValue('empId')) {
    showToast('Please enter an employee ID before saving', 'error');
    document.getElementById('empId')?.focus();
    return;
  }
  if (matchedEmployee && !contactVerified && (matchedEmployee.phone || matchedEmployee.email)) {
    showToast('Please verify the employee contact OTP first', 'error');
    document.getElementById('otpCode')?.focus();
    return;
  }

  const now = new Date();
  const record = {
    id: `SLP-${String(records.length + 1).padStart(3, '0')}`,
    createdAt: now.toISOString(),
    companyName: getInputValue('companyName'),
    companyAddress: getInputValue('companyAddress'),
    empName: getInputValue('empName'),
    empId: getInputValue('empId'),
    designation: getInputValue('designation'),
    department: getInputValue('department') || 'N/A',
    doj: getInputValue('doj'),
    panNo: getInputValue('panNo'),
    payMonth: getInputValue('payMonth'),
    payYear: getInputValue('payYear'),
    payPeriod: `${getInputValue('payMonth')} ${getInputValue('payYear')}`,
    earnings: {
      basicSalary: getNumericValue('basicSalary'),
      hra: getNumericValue('hra'),
      conveyance: getNumericValue('conveyance'),
      medical: getNumericValue('medical'),
      special: getNumericValue('special'),
      bonus: getNumericValue('bonus'),
      overtime: getNumericValue('overtime'),
      otherEarnings: getNumericValue('otherEarnings')
    },
    deductions: {
      pf: getNumericValue('pf'),
      profTax: getNumericValue('profTax'),
      tds: getNumericValue('tds'),
      loanDeduct: getNumericValue('loanDeduct'),
      otherDeduct: getNumericValue('otherDeduct')
    },
    logoPreview: document.getElementById('logoPreview')?.querySelector('img')?.src || '',
    netPay: getNumericValue('basicSalary') + getNumericValue('hra') + getNumericValue('conveyance') + getNumericValue('medical') + getNumericValue('special') + getNumericValue('bonus') + getNumericValue('overtime') + getNumericValue('otherEarnings') - (getNumericValue('pf') + getNumericValue('profTax') + getNumericValue('tds') + getNumericValue('loanDeduct') + getNumericValue('otherDeduct'))
  };

  records.push(record);
  localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records));
  updateSavedCount();
  renderRecords();
  showToast('Salary slip saved successfully');
}

function loadRecords() {
  const stored = localStorage.getItem(STORAGE_KEYS.records);
  records = stored ? JSON.parse(stored) : [];
  updateSavedCount();
  renderRecords();
}

function updateSavedCount() {
  const savedCount = document.getElementById('savedCount');
  if (savedCount) {
    savedCount.textContent = records.length;
  }
}

function renderRecords() {
  const recordsGrid = document.getElementById('recordsGrid');
  const emptyRecords = document.getElementById('emptyRecords');
  const searchInput = document.getElementById('searchInput');

  if (!recordsGrid || !emptyRecords || !searchInput) return;

  const query = searchInput.value.trim().toLowerCase();
  const filtered = records.filter((record) => {
    const text = `${record.empName} ${record.empId} ${record.payPeriod}`.toLowerCase();
    return text.includes(query);
  });

  if (!filtered.length) {
    recordsGrid.innerHTML = '';
    emptyRecords.style.display = 'flex';
    return;
  }

  emptyRecords.style.display = 'none';
  recordsGrid.innerHTML = filtered.map((record) => `
    <article class="record-card">
      <div class="record-header">
        <div>
          <div class="record-name">${record.empName}</div>
          <div class="record-id">${record.empId}</div>
        </div>
        <span class="record-badge">${record.payPeriod}</span>
      </div>
      <div class="record-details">
        <div class="record-row"><span>Company</span><span>${record.companyName}</span></div>
        <div class="record-row"><span>Department</span><span>${record.department}</span></div>
        <div class="record-row"><span>Net Pay</span><span class="record-net">${formatCurrency(record.netPay)}</span></div>
      </div>
      <div class="record-actions">
        <button onclick="viewRecord('${record.id}')">View</button>
        <button class="del-btn" onclick="deleteRecord('${record.id}')">Delete</button>
      </div>
    </article>
  `).join('');
}

function viewRecord(id) {
  const record = records.find((entry) => entry.id === id);
  if (!record) return;

  const generatorLink = document.querySelector('[data-page="generator"]');
  if (generatorLink) {
    showPage('generator', generatorLink);
  }

  applyFormData({
    companyName: record.companyName || '',
    companyAddress: record.companyAddress || '',
    empName: record.empName || '',
    empId: record.empId || '',
    designation: record.designation || '',
    department: record.department || '',
    doj: record.doj || '',
    panNo: record.panNo || '',
    payMonth: record.payMonth || '',
    payYear: record.payYear || '',
    basicSalary: record.earnings?.basicSalary ?? '',
    hra: record.earnings?.hra ?? '',
    conveyance: record.earnings?.conveyance ?? '',
    medical: record.earnings?.medical ?? '',
    special: record.earnings?.special ?? '',
    bonus: record.earnings?.bonus ?? '',
    overtime: record.earnings?.overtime ?? '',
    otherEarnings: record.earnings?.otherEarnings ?? '',
    pf: record.deductions?.pf ?? '',
    profTax: record.deductions?.profTax ?? '',
    tds: record.deductions?.tds ?? '',
    loanDeduct: record.deductions?.loanDeduct ?? '',
    otherDeduct: record.deductions?.otherDeduct ?? '',
    logoPreview: record.logoPreview || ''
  });
  persistDraft();
  generateSlip();
  showToast('Loaded saved record');
}

function deleteRecord(id) {
  records = records.filter((record) => record.id !== id);
  localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records));
  updateSavedCount();
  renderRecords();
  showToast('Record deleted');
}

function clearAllRecords() {
  if (!records.length) {
    showToast('There are no records to clear');
    return;
  }

  if (confirm('Clear all saved records?')) {
    records = [];
    localStorage.removeItem(STORAGE_KEYS.records);
    updateSavedCount();
    renderRecords();
    showToast('All records cleared');
  }
}

function exportCSV() {
  const rows = [
    ['Company Name', getInputValue('companyName')],
    ['Employee Name', getInputValue('empName')],
    ['Employee ID', getInputValue('empId')],
    ['Pay Period', `${getInputValue('payMonth')} ${getInputValue('payYear')}`],
    ['Net Pay', formatCurrency(getNumericValue('basicSalary') + getNumericValue('hra') + getNumericValue('conveyance') + getNumericValue('medical') + getNumericValue('special') + getNumericValue('bonus') + getNumericValue('overtime') + getNumericValue('otherEarnings') - (getNumericValue('pf') + getNumericValue('profTax') + getNumericValue('tds') + getNumericValue('loanDeduct') + getNumericValue('otherDeduct')))]
  ];

  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'salary-slip.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

function printSlip() {
  window.print();
}

function downloadPDF() {
  printSlip();
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toast.className = 'toast';
  }, 2800);
}

function toWords(number) {
  const value = Math.abs(Math.round(number));
  if (value === 0) return 'Zero';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five',
    'Six', 'Seven', 'Eight', 'Nine'
  ];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertUnderThousand(n) {
    if (n < 10) return ones[n];
    if (n < 20) return teens[n - 10];
    if (n < 100) return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`;
    const hundred = Math.floor(n / 100);
    const rem = n % 100;
    return `${ones[hundred]} Hundred${rem ? ' ' + convertUnderThousand(rem) : ''}`;
  }

  const crore = Math.floor(value / 10000000);
  const lakh = Math.floor((value % 10000000) / 100000);
  const thousand = Math.floor((value % 100000) / 1000);
  const rest = value % 1000;

  const groups = [];
  if (crore) groups.push(`${convertUnderThousand(crore)} Crore`);
  if (lakh) groups.push(`${convertUnderThousand(lakh)} Lakh`);
  if (thousand) groups.push(`${convertUnderThousand(thousand)} Thousand`);
  if (rest) groups.push(convertUnderThousand(rest));

  return groups.join(' ');
}

function loadEmployees() {
  const stored = localStorage.getItem(STORAGE_KEYS.employees);
  employees = stored ? JSON.parse(stored) : [];
  renderEmployees();
  updateEmployeeProfile();
  updatePayrollDashboard();
  syncEmployeeDetailsFromId();
}

function loadDepartments() {
  const stored = localStorage.getItem(STORAGE_KEYS.departments);
  departments = stored ? JSON.parse(stored) : ['Engineering', 'HR', 'Finance', 'Sales', 'Operations'];
  localStorage.setItem(STORAGE_KEYS.departments, JSON.stringify(departments));
  renderDepartments();
  populateDepartmentFilters();
}

function renderDepartments() {
  const tags = document.getElementById('departmentTags');
  const select = document.getElementById('empManageDepartment');
  const filterSelect = document.getElementById('employeeFilterDepartment');

  if (tags) {
    tags.innerHTML = departments.map((dept) => `
      <span class="dept-tag">${dept}<button onclick="removeDepartment('${dept}')" title="Remove Department">×</button></span>
    `).join('');
  }

  if (select) {
    select.innerHTML = departments.map((dept) => `<option value="${dept}">${dept}</option>`).join('');
  }

  if (filterSelect) {
    filterSelect.innerHTML = '<option value="All">All Departments</option>' + departments.map((dept) => `<option value="${dept}">${dept}</option>`).join('');
  }
}

function populateDepartmentFilters() {
  renderDepartments();
}

function addDepartment() {
  const input = document.getElementById('departmentInput');
  const value = input?.value.trim();
  if (!value) {
    showToast('Please enter a department name');
    return;
  }
  if (!departments.includes(value)) {
    departments.push(value);
    localStorage.setItem(STORAGE_KEYS.departments, JSON.stringify(departments));
    renderDepartments();
    showToast('Department added');
  } else {
    showToast('Department already exists');
  }
  if (input) input.value = '';
}

function removeDepartment(name) {
  departments = departments.filter((dept) => dept !== name);
  localStorage.setItem(STORAGE_KEYS.departments, JSON.stringify(departments));
  renderDepartments();
  showToast('Department removed');
}

function generateEmployeeId() {
  const prefix = 'EMP';
  const next = employees.length + 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

function resetEmployeeForm() {
  employeeFormMode = 'add';
  employeeEditId = null;
  document.getElementById('empManageId').value = generateEmployeeId();
  document.getElementById('empManageStatus').value = 'Active';
  document.getElementById('empManageName').value = '';
  document.getElementById('empManageEmail').value = '';
  document.getElementById('empManagePhone').value = '';
  document.getElementById('empManageDepartment').value = departments[0] || '';
  document.getElementById('empManagePosition').value = '';
  document.getElementById('empManageSalary').value = '';
  document.getElementById('empManageJoinDate').value = '';
  document.getElementById('empManageAddress').value = '';
  document.getElementById('empPhotoPreview').innerHTML = '<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="8" fill="#EFF6FF"/><path d="M12 28l6-8 4 5 3-4 5 7H12z" fill="#BFDBFE"/><circle cx="26" cy="16" r="3" fill="#93C5FD"/></svg>';
  document.getElementById('empPhotoUpload').value = '';
}

function saveEmployee() {
  const name = getInputValue('empManageName');
  const department = getInputValue('empManageDepartment');
  if (!name || !department) {
    showToast('Please complete required employee fields');
    return;
  }

  const payload = {
    id: employeeFormMode === 'edit' ? employeeEditId : generateEmployeeId(),
    name,
    email: getInputValue('empManageEmail'),
    phone: getInputValue('empManagePhone'),
    department,
    position: getInputValue('empManagePosition'),
    salary: Number(document.getElementById('empManageSalary')?.value || 0),
    joinDate: getInputValue('empManageJoinDate'),
    address: getInputValue('empManageAddress'),
    status: document.getElementById('empManageStatus').value,
    photo: document.getElementById('empPhotoPreview')?.querySelector('img')?.src || ''
  };

  if (employeeFormMode === 'edit') {
    employees = employees.map((emp) => emp.id === payload.id ? payload : emp);
    showToast('Employee updated');
  } else {
    employees.push(payload);
    showToast('Employee added');
  }

  localStorage.setItem(STORAGE_KEYS.employees, JSON.stringify(employees));
  renderEmployees();
  updateEmployeeProfile();
  updatePayrollDashboard();
  resetEmployeeForm();
}

function handleEmployeePhotoUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    showToast('Please upload an image smaller than 2MB');
    return;
  }
  const reader = new FileReader();
  reader.onload = function () {
    const preview = document.getElementById('empPhotoPreview');
    if (preview) {
      preview.innerHTML = `<img src="${reader.result}" alt="Employee photo">`;
    }
  };
  reader.readAsDataURL(file);
}

function attachEmployeeSorting() {
  document.querySelectorAll('.sort-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.sort;
      if (currentSort.key === key) {
        currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
      } else {
        currentSort.key = key;
        currentSort.direction = 'asc';
      }
      renderEmployees();
    });
  });
}

function renderEmployees() {
  const search = document.getElementById('employeeSearch')?.value.toLowerCase() || '';
  const statusFilter = document.getElementById('employeeFilterStatus')?.value || 'All';
  const departmentFilter = document.getElementById('employeeFilterDepartment')?.value || 'All';
  const tbody = document.getElementById('employeeTableBody');
  if (!tbody) return;

  let filtered = employees.filter((emp) => {
    const matchesSearch = `${emp.id} ${emp.name} ${emp.department} ${emp.position}`.toLowerCase().includes(search);
    const matchesStatus = statusFilter === 'All' || emp.status === statusFilter;
    const matchesDepartment = departmentFilter === 'All' || emp.department === departmentFilter;
    return matchesSearch && matchesStatus && matchesDepartment;
  });

  filtered = filtered.sort((a, b) => {
    const direction = currentSort.direction === 'asc' ? 1 : -1;
    const key = currentSort.key;
    if (key === 'joinDate' || key === 'id') {
      const aValue = key === 'id' ? a.id : a.joinDate || '';
      const bValue = key === 'id' ? b.id : b.joinDate || '';
      return aValue.localeCompare(bValue) * direction;
    }
    return String(a[key] || '').localeCompare(String(b[key] || '')) * direction;
  });

  tbody.innerHTML = filtered.map((emp) => `
    <tr>
      <td>${emp.id}</td>
      <td>
        <div class="employee-name-cell">
          <img class="employee-photo-sm" src="${emp.photo || 'https://via.placeholder.com/40'}" alt="${emp.name}" />
          <div>
            <div>${emp.name}</div>
            <small>${emp.email || ''}</small>
          </div>
        </div>
      </td>
      <td>${emp.department}</td>
      <td><span class="status-pill ${emp.status.toLowerCase()}">${emp.status}</span></td>
      <td>${formatDate(emp.joinDate)}</td>
      <td class="table-actions">
        <button class="btn-icon" onclick="editEmployee('${emp.id}')" title="Edit">✎</button>
        <button class="btn-icon" onclick="deleteEmployee('${emp.id}')" title="Delete">🗑</button>
      </td>
    </tr>
  `).join('');
}

function updateEmployeeProfile() {
  const profileName = document.getElementById('profileName');
  const profileMeta = document.getElementById('profileMeta');
  const profileStatus = document.getElementById('profileStatus');
  const profileDepartment = document.getElementById('profileDepartment');
  const profileJoinDate = document.getElementById('profileJoinDate');
  const profileAvatar = document.getElementById('profileAvatar');

  if (!profileName || !profileMeta || !profileStatus || !profileDepartment || !profileJoinDate || !profileAvatar) return;

  const selected = employees[0];
  if (!selected) {
    profileName.textContent = 'Employee Profile';
    profileMeta.textContent = 'Select or add an employee';
    profileStatus.textContent = '—';
    profileDepartment.textContent = '—';
    profileJoinDate.textContent = '—';
    profileAvatar.innerHTML = '<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="20" fill="#E2E8F0"/><path d="M20 20a4 4 0 100-8 4 4 0 000 8zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z" fill="#64748B"/></svg>';
    return;
  }

  profileName.textContent = selected.name;
  profileMeta.textContent = `${selected.id} · ${selected.position || 'Employee'}`;
  profileStatus.textContent = selected.status;
  profileDepartment.textContent = selected.department;
  profileJoinDate.textContent = formatDate(selected.joinDate);
  profileAvatar.innerHTML = selected.photo
    ? `<img src="${selected.photo}" alt="${selected.name}" />`
    : '<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="20" fill="#E2E8F0"/><path d="M20 20a4 4 0 100-8 4 4 0 000 8zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z" fill="#64748B"/></svg>';
}

function editEmployee(id) {
  const employee = employees.find((item) => item.id === id);
  if (!employee) return;
  employeeFormMode = 'edit';
  employeeEditId = id;
  document.getElementById('empManageId').value = employee.id;
  document.getElementById('empManageStatus').value = employee.status || 'Active';
  document.getElementById('empManageName').value = employee.name || '';
  document.getElementById('empManageEmail').value = employee.email || '';
  document.getElementById('empManagePhone').value = employee.phone || '';
  document.getElementById('empManageDepartment').value = employee.department || departments[0] || '';
  document.getElementById('empManagePosition').value = employee.position || '';
  document.getElementById('empManageSalary').value = employee.salary || '';
  document.getElementById('empManageJoinDate').value = employee.joinDate || '';
  document.getElementById('empManageAddress').value = employee.address || '';
  const preview = document.getElementById('empPhotoPreview');
  if (preview) {
    preview.innerHTML = employee.photo
      ? `<img src="${employee.photo}" alt="Employee photo">`
      : '<svg viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="8" fill="#EFF6FF"/><path d="M12 28l6-8 4 5 3-4 5 7H12z" fill="#BFDBFE"/><circle cx="26" cy="16" r="3" fill="#93C5FD"/></svg>';
  }
  showPage('employees', document.querySelector('[data-page="employees"]'));
  showToast('Employee loaded for editing');
}

function deleteEmployee(id) {
  if (!confirm('Delete this employee?')) return;
  employees = employees.filter((employee) => employee.id !== id);
  localStorage.setItem(STORAGE_KEYS.employees, JSON.stringify(employees));
  renderEmployees();
  updateEmployeeProfile();
  updatePayrollDashboard();
  showToast('Employee deleted');
}

function updatePayrollDashboard() {
  const salaryValues = employees.map((emp) => Number(emp.salary || 0));
  const totalEmployees = employees.length;
  const totalPayroll = salaryValues.reduce((sum, value) => sum + value, 0);
  const averageSalary = totalEmployees ? Math.round(totalPayroll / totalEmployees) : 0;
  const highestSalary = salaryValues.length ? Math.max(...salaryValues) : 0;
  const lowestSalary = salaryValues.length ? Math.min(...salaryValues) : 0;

  const departmentMap = {};
  employees.forEach((emp) => {
    const dept = emp.department || 'Unassigned';
    departmentMap[dept] = (departmentMap[dept] || 0) + (Number(emp.salary) || 0);
  });

  const departmentLabels = Object.keys(departmentMap);
  const departmentValues = Object.values(departmentMap);

  const monthlyTrend = Array.from({ length: 6 }, (_, index) => {
    const month = new Date();
    month.setMonth(month.getMonth() - (5 - index));
    const label = month.toLocaleString('en-IN', { month: 'short' });
    const value = employees.reduce((sum, emp) => {
      const empMonth = emp.joinDate ? new Date(emp.joinDate).getMonth() : null;
      return sum + (empMonth === month.getMonth() && emp.joinDate && new Date(emp.joinDate).getFullYear() === month.getFullYear()
        ? Number(emp.salary || 0)
        : 0);
    }, 0);
    return { label, value };
  });

  document.getElementById('statEmployees').textContent = totalEmployees;
  document.getElementById('statPayroll').textContent = formatCurrency(totalPayroll);
  document.getElementById('statDeductions').textContent = formatCurrency(totalPayroll * 0.12);
  document.getElementById('statBonuses').textContent = formatCurrency(totalPayroll * 0.08);
  document.getElementById('statAverage').textContent = formatCurrency(averageSalary);
  document.getElementById('statHighest').textContent = formatCurrency(highestSalary);
  document.getElementById('statLowest').textContent = formatCurrency(lowestSalary);

  updateChart('departmentChart', departmentLabels, departmentValues, 'bar', 'Department Salary');
  updateChart('trendChart', monthlyTrend.map((item) => item.label), monthlyTrend.map((item) => item.value), 'line', 'Payroll Trend');
}

function updateChart(canvasId, labels, values, type, label) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (window[`${canvasId}Chart`]) {
    window[`${canvasId}Chart`].destroy();
  }

  const isDark = document.body.dataset.theme === 'dark';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.15)' : 'rgba(15, 23, 42, 0.08)';
  const textColor = isDark ? '#E2E8F0' : '#0F172A';
  const backgroundColors = values.map((_, index) => index % 2 === 0 ? 'rgba(37, 99, 235, 0.75)' : 'rgba(16, 185, 129, 0.7)');

  window[`${canvasId}Chart`] = new Chart(ctx, {
    type,
    data: {
      labels,
      datasets: [{
        label,
        data: values,
        backgroundColor: type === 'bar' ? backgroundColors : 'rgba(37, 99, 235, 0.15)',
        borderColor: 'rgba(37, 99, 235, 0.95)',
        borderWidth: 2,
        fill: type === 'line',
        tension: 0.3,
        pointRadius: 3,
        pointBackgroundColor: '#2563EB'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: textColor }
        },
        y: {
          grid: { color: gridColor },
          ticks: { color: textColor },
          beginAtZero: true
        }
      }
    }
  });
}

function loadAttendanceData() {
  const stored = localStorage.getItem(STORAGE_KEYS.attendance);
  attendanceRecords = stored ? JSON.parse(stored) : [];
  populateAttendanceEmployeeSelect();
  populateAttendanceMonthSelect();
  initAttendanceControls();
  renderAttendanceCalendar();
}

function populateAttendanceEmployeeSelect() {
  const select = document.getElementById('attendanceEmployeeSelect');
  if (!select) return;

  select.innerHTML = employees.length
    ? employees.map((employee) => `<option value="${employee.id}" ${employee.id === currentAttendanceEmployee ? 'selected' : ''}>${employee.name} (${employee.id})</option>`).join('')
    : '<option value="">No employees</option>';

  if (!currentAttendanceEmployee && employees.length) {
    currentAttendanceEmployee = employees[0].id;
    select.value = currentAttendanceEmployee;
  }
}

function populateAttendanceMonthSelect() {
  const select = document.getElementById('attendanceMonthSelect');
  if (!select) return;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  select.innerHTML = months.map((month, index) => `<option value="${index}" ${index === currentAttendanceMonth ? 'selected' : ''}>${month}</option>`).join('');
}

function initAttendanceControls() {
  const yearInput = document.getElementById('attendanceYearInput');
  if (yearInput) yearInput.value = currentAttendanceYear;
}

function changeMonth(step) {
  const month = currentAttendanceMonth + step;
  const date = new Date(currentAttendanceYear, month, 1);
  currentAttendanceMonth = date.getMonth();
  currentAttendanceYear = date.getFullYear();
  populateAttendanceMonthSelect();
  document.getElementById('attendanceYearInput').value = currentAttendanceYear;
  renderAttendanceCalendar();
}

function loadAttendanceForSelectedEmployee() {
  const select = document.getElementById('attendanceEmployeeSelect');
  if (select) {
    currentAttendanceEmployee = select.value;
  }
  renderAttendanceCalendar();
}

function getAttendanceKey(employeeId, date) {
  return `${employeeId}::${date}`;
}

function getAttendanceRecordsForEmployee(employeeId) {
  return attendanceRecords.filter((record) => record.employeeId === employeeId);
}

function renderAttendanceCalendar() {
  const grid = document.getElementById('attendanceGrid');
  const label = document.getElementById('attendanceMonthLabel');
  const yearInput = document.getElementById('attendanceYearInput');
  if (!grid || !label || !yearInput) return;

  currentAttendanceYear = Number(yearInput.value || new Date().getFullYear());
  currentAttendanceMonth = Number(document.getElementById('attendanceMonthSelect')?.value || currentAttendanceMonth);
  label.textContent = `${new Date(currentAttendanceYear, currentAttendanceMonth).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}`;

  const firstDay = new Date(currentAttendanceYear, currentAttendanceMonth, 1);
  const lastDay = new Date(currentAttendanceYear, currentAttendanceMonth + 1, 0);
  const startDate = new Date(firstDay);
  startDate.setDate(startDate.getDate() - firstDay.getDay());
  const endDate = new Date(lastDay);
  endDate.setDate(endDate.getDate() + (6 - lastDay.getDay()));

  grid.innerHTML = '';
  const currentEmployeeId = currentAttendanceEmployee;
  const employeeRecords = getAttendanceRecordsForEmployee(currentEmployeeId);

  for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
    const cellDate = date.toISOString().split('T')[0];
    const record = employeeRecords.find((entry) => entry.date === cellDate);
    const isCurrentMonth = date.getMonth() === currentAttendanceMonth;
    const status = record?.status || '';
    const className = `attendance-cell ${isCurrentMonth ? '' : 'muted'} ${status ? 'has-status' : ''}`;
    const statusClass = status ? status.toLowerCase().replace(/\s+/g, '-') : '';

    grid.innerHTML += `
      <button class="${className} ${statusClass}" data-date="${cellDate}" onclick="selectAttendanceDate('${cellDate}')">
        <span>${date.getDate()}</span>
        <small>${status || '—'}</small>
      </button>
    `;
  }

  renderAttendanceReport();
  updateAttendanceSummary();
}

function selectAttendanceDate(date) {
  selectedAttendanceDate = date;
  const record = attendanceRecords.find((item) => item.employeeId === currentAttendanceEmployee && item.date === date);
  const statusSelect = document.getElementById('attendanceStatusSelect');
  const lateInput = document.getElementById('attendanceLateInput');
  const notesInput = document.getElementById('attendanceNotesInput');

  if (statusSelect) statusSelect.value = record?.status || 'Present';
  if (lateInput) lateInput.value = record?.lateArrival || 0;
  if (notesInput) notesInput.value = record?.notes || '';
}

function saveAttendanceRecord() {
  if (!currentAttendanceEmployee) {
    showToast('Please select an employee');
    return;
  }
  if (!selectedAttendanceDate) {
    showToast('Please choose a date from the calendar');
    return;
  }

  const record = {
    employeeId: currentAttendanceEmployee,
    date: selectedAttendanceDate,
    status: document.getElementById('attendanceStatusSelect')?.value || 'Present',
    lateArrival: Number(document.getElementById('attendanceLateInput')?.value || 0),
    notes: document.getElementById('attendanceNotesInput')?.value || ''
  };

  attendanceRecords = attendanceRecords.filter((item) => !(item.employeeId === record.employeeId && item.date === record.date));
  attendanceRecords.push(record);
  localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceRecords));
  renderAttendanceCalendar();
  showToast('Attendance saved');
}

function applyAttendanceToMonth() {
  if (!currentAttendanceEmployee) {
    showToast('Please select an employee');
    return;
  }
  const selectedStatus = document.getElementById('attendanceStatusSelect')?.value || 'Present';
  const selectedLate = Number(document.getElementById('attendanceLateInput')?.value || 0);
  const selectedNotes = document.getElementById('attendanceNotesInput')?.value || '';
  const daysInMonth = new Date(currentAttendanceYear, currentAttendanceMonth + 1, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${currentAttendanceYear}-${String(currentAttendanceMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    attendanceRecords = attendanceRecords.filter((item) => !(item.employeeId === currentAttendanceEmployee && item.date === date));
    attendanceRecords.push({
      employeeId: currentAttendanceEmployee,
      date,
      status: selectedStatus,
      lateArrival: selectedLate,
      notes: selectedNotes
    });
  }

  localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceRecords));
  renderAttendanceCalendar();
  showToast('Month attendance applied');
}

function renderAttendanceReport() {
  const body = document.getElementById('attendanceReportBody');
  if (!body) return;
  const recordsForMonth = attendanceRecords.filter((record) =>
    record.employeeId === currentAttendanceEmployee &&
    record.date.startsWith(`${currentAttendanceYear}-${String(currentAttendanceMonth + 1).padStart(2, '0')}`)
  );
  body.innerHTML = recordsForMonth.map((record) => `
    <tr>
      <td>${formatDate(record.date)}</td>
      <td>${record.status}</td>
      <td>${record.lateArrival || 0}</td>
      <td>${record.notes || '—'}</td>
    </tr>
  `).join('');
}

function updateAttendanceSummary() {
  const employeeRecords = attendanceRecords.filter((record) => record.employeeId === currentAttendanceEmployee);
  const monthRecords = employeeRecords.filter((record) =>
    record.date.startsWith(`${currentAttendanceYear}-${String(currentAttendanceMonth + 1).padStart(2, '0')}`)
  );

  const present = monthRecords.filter((r) => r.status === 'Present').length;
  const absent = monthRecords.filter((r) => r.status === 'Absent').length;
  const half = monthRecords.filter((r) => r.status === 'Half Day').length;
  const leave = monthRecords.filter((r) => r.status === 'Paid Leave' || r.status === 'Unpaid Leave').length;
  const late = monthRecords.filter((r) => Number(r.lateArrival || 0) > 0).length;
  const workDays = monthRecords.length;
  const attendancePercent = workDays ? Math.round(((present + half * 0.5) / workDays) * 100) : 0;

  const employee = employees.find((item) => item.id === currentAttendanceEmployee);
  const salary = employee && employee.salary ? Number(employee.salary) : 0;
  const estimatedSalary = Math.round((salary * attendancePercent) / 100);

  document.getElementById('summaryPresent').textContent = present;
  document.getElementById('summaryAbsent').textContent = absent;
  document.getElementById('summaryHalf').textContent = half;
  document.getElementById('summaryLeave').textContent = leave;
  document.getElementById('summaryLate').textContent = late;
  document.getElementById('summaryPercent').textContent = `${attendancePercent}%`;
  document.getElementById('summarySalary').textContent = formatCurrency(estimatedSalary);
}
