// API Configuration
const getApiBaseUrl = () => {
    if (window.location.hostname !== 'localhost' && 
        window.location.hostname !== '127.0.0.1' &&
        !window.location.port) {
        return '/api';
    }
    return `${window.location.protocol}//${window.location.hostname}:${window.location.port || 3001}/api`;
};

const API_BASE_URL = getApiBaseUrl();

// API Helper Function
async function apiCall(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'API request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// State
let allAssets = [];
let filteredAssets = [];
let scheduledMaintenance = [];

// DOM Elements
const addAssetForm = document.getElementById('addAssetForm');
const addAssetSection = document.getElementById('addAssetSection');
const toggleAddAssetBtn = document.getElementById('toggleAddAssetBtn');
const editAssetForm = document.getElementById('editAssetForm');
const assetsList = document.getElementById('assetsList');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const clearFiltersBtn = document.getElementById('clearFilters');
const editModal = document.getElementById('editModal');
const closeModal = document.getElementById('closeModal');
const cancelEdit = document.getElementById('cancelEdit');
const assetCount = document.getElementById('assetCount');
const scheduledMaintenanceList = document.getElementById('scheduledMaintenanceList');
const scheduledCount = document.getElementById('scheduledCount');
const scheduleMaintenanceModal = document.getElementById('scheduleMaintenanceModal');
const scheduleMaintenanceForm = document.getElementById('scheduleMaintenanceForm');
const closeScheduleModalBtn = document.getElementById('closeScheduleModal');
const cancelSchedule = document.getElementById('cancelSchedule');
const completeMaintenanceModal = document.getElementById('completeMaintenanceModal');
const completeMaintenanceForm = document.getElementById('completeMaintenanceForm');
const closeCompleteModalBtn = document.getElementById('closeCompleteModal');
const cancelComplete = document.getElementById('cancelComplete');
const viewMaintenanceModal = document.getElementById('viewMaintenanceModal');
const closeViewModalBtn = document.getElementById('closeViewModal');
const maintenanceHistoryContent = document.getElementById('maintenanceHistoryContent');

// Load all assets
async function loadAssets() {
    try {
        allAssets = await apiCall('/assets');
        filteredAssets = [...allAssets];
        renderAssets();
        updateAssetCount();
        await loadScheduledMaintenance();
    } catch (error) {
        showError('Failed to load assets: ' + error.message);
    }
}

// Load scheduled maintenance
async function loadScheduledMaintenance() {
    try {
        scheduledMaintenance = await apiCall('/maintenance/scheduled');
        renderScheduledMaintenance();
        updateScheduledCount();
    } catch (error) {
        console.error('Failed to load scheduled maintenance:', error);
    }
}

// Add new asset
async function addAsset(assetData) {
    try {
        const result = await apiCall('/assets', {
            method: 'POST',
            body: JSON.stringify(assetData)
        });
        
        if (result.success) {
            showSuccess('Asset added successfully!');
            addAssetForm.reset();
            hideAddAssetForm();
            await loadAssets();
        }
    } catch (error) {
        showError('Failed to add asset: ' + error.message);
    }
}

// Toggle add asset form visibility
function toggleAddAssetForm() {
    if (!addAssetSection) return;
    if (addAssetSection.style.display === 'none' || addAssetSection.style.display === '') {
        showAddAssetForm();
    } else {
        hideAddAssetForm();
    }
}

// Show add asset form
function showAddAssetForm() {
    if (addAssetSection && toggleAddAssetBtn) {
        addAssetSection.style.display = 'block';
        toggleAddAssetBtn.textContent = '− Hide Form';
        // Scroll to form smoothly
        addAssetSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// Hide add asset form
function hideAddAssetForm() {
    if (addAssetSection && toggleAddAssetBtn) {
        addAssetSection.style.display = 'none';
        toggleAddAssetBtn.textContent = '+ Add New Asset';
        if (addAssetForm) {
            addAssetForm.reset();
        }
    }
}

// Update asset
async function updateAsset(id, assetData) {
    try {
        const result = await apiCall(`/assets/${id}`, {
            method: 'PUT',
            body: JSON.stringify(assetData)
        });
        
        if (result.success) {
            showSuccess('Asset updated successfully!');
            closeEditModal();
            await loadAssets();
        }
    } catch (error) {
        showError('Failed to update asset: ' + error.message);
    }
}

// Delete asset
async function deleteAsset(id) {
    if (!confirm('Are you sure you want to delete this asset?')) {
        return;
    }
    
    try {
        const result = await apiCall(`/assets/${id}`, {
            method: 'DELETE'
        });
        
        if (result.success) {
            showSuccess('Asset deleted successfully!');
            await loadAssets();
        }
    } catch (error) {
        showError('Failed to delete asset: ' + error.message);
    }
}

// Render assets
async function renderAssets() {
    if (filteredAssets.length === 0) {
        assetsList.innerHTML = '<p class="empty-state">No assets found. Try adjusting your search or filters.</p>';
        return;
    }
    
    // Load maintenance for each asset
    const assetsWithMaintenance = await Promise.all(filteredAssets.map(async (asset) => {
        try {
            const maintenance = await apiCall(`/assets/${asset.id}/maintenance`);
            return { ...asset, maintenance };
        } catch (error) {
            return { ...asset, maintenance: [] };
        }
    }));
    
    assetsList.innerHTML = assetsWithMaintenance.map(asset => {
        const warrantyWarning = getWarrantyWarning(asset);
        const scheduledCount = (asset.maintenance || []).filter(m => m.status === 'scheduled').length;
        const completedCount = (asset.maintenance || []).filter(m => m.status === 'completed').length;
        return `
            <div class="asset-card">
                <h3>${escapeHtml(asset.name)}</h3>
                <span class="category-badge">${escapeHtml(asset.category)}</span>
                ${asset.location ? `<div class="asset-info"><strong>Location:</strong> ${escapeHtml(asset.location)}</div>` : ''}
                ${asset.purchaseDate ? `<div class="asset-info"><strong>Purchase Date:</strong> ${formatDate(asset.purchaseDate)}</div>` : ''}
                ${asset.purchasePrice ? `<div class="asset-info"><strong>Purchase Price:</strong> $${parseFloat(asset.purchasePrice).toFixed(2)}</div>` : ''}
                ${asset.serialNumber ? `<div class="asset-info"><strong>Serial Number:</strong> ${escapeHtml(asset.serialNumber)}</div>` : ''}
                ${asset.warrantyExpiry ? `<div class="asset-info"><strong>Warranty Expires:</strong> ${formatDate(asset.warrantyExpiry)}</div>` : ''}
                ${warrantyWarning}
                ${asset.notes ? `<div class="asset-info"><strong>Notes:</strong> ${escapeHtml(asset.notes)}</div>` : ''}
                <div class="maintenance-summary">
                    <span class="maintenance-badge scheduled">${scheduledCount} Scheduled</span>
                    <span class="maintenance-badge completed">${completedCount} Completed</span>
                </div>
                <div class="asset-actions">
                    <button class="btn btn-maintenance" onclick="openScheduleModal('${asset.id}')">Schedule Maintenance</button>
                    <button class="btn btn-history" onclick="openMaintenanceHistory('${asset.id}')">View History</button>
                    <button class="btn btn-edit" onclick="openEditModal('${asset.id}')">Edit</button>
                    <button class="btn btn-danger" onclick="deleteAsset('${asset.id}')">Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

// Render scheduled maintenance
function renderScheduledMaintenance() {
    if (!scheduledMaintenanceList) return;
    if (scheduledMaintenance.length === 0) {
        scheduledMaintenanceList.innerHTML = '<p class="empty-state">No scheduled maintenance. Schedule maintenance from asset cards!</p>';
        return;
    }
    
    // Get asset names for display
    const maintenanceWithAssets = scheduledMaintenance.map(maintenance => {
        const asset = allAssets.find(a => a.id === maintenance.assetId);
        return { ...maintenance, assetName: asset ? asset.name : 'Unknown Asset' };
    });
    
    // Sort by scheduled date (earliest first)
    maintenanceWithAssets.sort((a, b) => {
        const dateA = new Date(a.scheduledDate);
        const dateB = new Date(b.scheduledDate);
        return dateA - dateB;
    });
    
    scheduledMaintenanceList.innerHTML = maintenanceWithAssets.map(maintenance => {
        const scheduledDate = new Date(maintenance.scheduledDate);
        const today = new Date();
        const daysUntil = Math.ceil((scheduledDate - today) / (1000 * 60 * 60 * 24));
        const isOverdue = daysUntil < 0;
        const isDueSoon = daysUntil >= 0 && daysUntil <= 7;
        
        return `
            <div class="maintenance-item ${isOverdue ? 'overdue' : ''} ${isDueSoon ? 'due-soon' : ''}">
                <div class="maintenance-item-header">
                    <div class="maintenance-asset-primary">${escapeHtml(maintenance.assetName)}</div>
                    <h4>${escapeHtml(maintenance.task)}</h4>
                </div>
                <div class="maintenance-item-details">
                    <div class="maintenance-info">
                        <strong>Scheduled:</strong> ${formatDate(maintenance.scheduledDate)}
                        ${isOverdue ? ` <span class="overdue-badge">OVERDUE</span>` : ''}
                        ${isDueSoon && !isOverdue ? ` <span class="due-soon-badge">Due Soon</span>` : ''}
                    </div>
                    ${maintenance.recurrence !== 'none' ? `<div class="maintenance-info"><strong>Recurrence:</strong> ${maintenance.recurrence}</div>` : ''}
                    ${maintenance.notes ? `<div class="maintenance-info"><strong>Notes:</strong> ${escapeHtml(maintenance.notes)}</div>` : ''}
                </div>
                <div class="maintenance-item-actions">
                    <button class="btn btn-complete" onclick="openCompleteModal('${maintenance.id}')">Mark Complete</button>
                    <button class="btn btn-edit" onclick="editScheduledMaintenance('${maintenance.id}')">Edit</button>
                    <button class="btn btn-danger" onclick="deleteMaintenance('${maintenance.id}')">Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

// Update scheduled count
function updateScheduledCount() {
    if (!scheduledCount) return;
    const count = scheduledMaintenance.length;
    scheduledCount.textContent = `${count} scheduled`;
}

// Get warranty warning
function getWarrantyWarning(asset) {
    if (!asset.warrantyExpiry) return '';
    
    const expiryDate = new Date(asset.warrantyExpiry);
    const today = new Date();
    const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) {
        return '<div class="warranty-warning warranty-expired">⚠️ Warranty has expired</div>';
    } else if (daysUntilExpiry <= 30) {
        return `<div class="warranty-warning">⚠️ Warranty expires in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''}</div>`;
    }
    
    return '';
}

// Filter assets
function filterAssets() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const category = categoryFilter.value;
    
    filteredAssets = allAssets.filter(asset => {
        const matchesSearch = !searchTerm || 
            asset.name.toLowerCase().includes(searchTerm) ||
            asset.category.toLowerCase().includes(searchTerm) ||
            (asset.location && asset.location.toLowerCase().includes(searchTerm)) ||
            (asset.serialNumber && asset.serialNumber.toLowerCase().includes(searchTerm));
        
        const matchesCategory = !category || asset.category === category;
        
        return matchesSearch && matchesCategory;
    });
    
    renderAssets();
    updateAssetCount();
}

// Update asset count
function updateAssetCount() {
    const count = filteredAssets.length;
    const total = allAssets.length;
    assetCount.textContent = `${count} asset${count !== 1 ? 's' : ''}${count !== total ? ` (of ${total} total)` : ''}`;
}

// Open edit modal
async function openEditModal(id) {
    try {
        const asset = await apiCall(`/assets/${id}`);
        
        document.getElementById('editAssetId').value = asset.id;
        document.getElementById('editAssetName').value = asset.name || '';
        document.getElementById('editAssetCategory').value = asset.category || '';
        document.getElementById('editAssetLocation').value = asset.location || '';
        document.getElementById('editAssetSerialNumber').value = asset.serialNumber || '';
        document.getElementById('editAssetPurchaseDate').value = asset.purchaseDate ? asset.purchaseDate.split('T')[0] : '';
        document.getElementById('editAssetPurchasePrice').value = asset.purchasePrice || '';
        document.getElementById('editAssetWarrantyExpiry').value = asset.warrantyExpiry ? asset.warrantyExpiry.split('T')[0] : '';
        document.getElementById('editAssetNotes').value = asset.notes || '';
        
        editModal.classList.add('active');
    } catch (error) {
        showError('Failed to load asset: ' + error.message);
    }
}

// Close edit modal
function closeEditModal() {
    editModal.classList.remove('active');
    editAssetForm.reset();
}

// Utility functions
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showError(message) {
    alert('Error: ' + message);
}

function showSuccess(message) {
    alert('Success: ' + message);
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    loadAssets();
    
    // Toggle add asset form button
    if (toggleAddAssetBtn) {
        toggleAddAssetBtn.addEventListener('click', toggleAddAssetForm);
    }
    
    // Add asset form
    if (addAssetForm) {
        addAssetForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const assetData = {
                name: document.getElementById('assetName').value.trim(),
                category: document.getElementById('assetCategory').value,
                location: document.getElementById('assetLocation').value.trim(),
                purchaseDate: document.getElementById('assetPurchaseDate').value,
                purchasePrice: document.getElementById('assetPurchasePrice').value,
                warrantyExpiry: document.getElementById('assetWarrantyExpiry').value,
                serialNumber: document.getElementById('assetSerialNumber').value.trim(),
                notes: document.getElementById('assetNotes').value.trim()
            };
            
            await addAsset(assetData);
        });
    }
    
    // Edit asset form
    editAssetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const id = document.getElementById('editAssetId').value;
        const assetData = {
            name: document.getElementById('editAssetName').value.trim(),
            category: document.getElementById('editAssetCategory').value,
            location: document.getElementById('editAssetLocation').value.trim(),
            purchaseDate: document.getElementById('editAssetPurchaseDate').value,
            purchasePrice: document.getElementById('editAssetPurchasePrice').value,
            warrantyExpiry: document.getElementById('editAssetWarrantyExpiry').value,
            serialNumber: document.getElementById('editAssetSerialNumber').value.trim(),
            notes: document.getElementById('editAssetNotes').value.trim()
        };
        
        await updateAsset(id, assetData);
    });
    
    // Search and filter
    searchInput.addEventListener('input', filterAssets);
    categoryFilter.addEventListener('change', filterAssets);
    
    // Clear filters
    clearFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        categoryFilter.value = '';
        filterAssets();
    });
    
    // Modal controls
    closeModal.addEventListener('click', closeEditModal);
    cancelEdit.addEventListener('click', closeEditModal);
    
    editModal.addEventListener('click', (e) => {
        if (e.target === editModal) {
            closeEditModal();
        }
    });
    
    // Escape key to close modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (editModal && editModal.classList.contains('active')) {
                closeEditModal();
            } else if (scheduleMaintenanceModal && scheduleMaintenanceModal.classList.contains('active')) {
                closeScheduleModal();
            } else if (completeMaintenanceModal && completeMaintenanceModal.classList.contains('active')) {
                closeCompleteModal();
            } else if (viewMaintenanceModal && viewMaintenanceModal.classList.contains('active')) {
                closeViewModal();
            }
        }
    });
    
    // Maintenance modal close button handlers
    if (closeScheduleModalBtn) {
        closeScheduleModalBtn.addEventListener('click', closeScheduleModal);
    }
    if (cancelSchedule) {
        cancelSchedule.addEventListener('click', closeScheduleModal);
    }
    if (closeCompleteModalBtn) {
        closeCompleteModalBtn.addEventListener('click', closeCompleteModal);
    }
    if (cancelComplete) {
        cancelComplete.addEventListener('click', closeCompleteModal);
    }
    if (closeViewModalBtn) {
        closeViewModalBtn.addEventListener('click', closeViewModal);
    }
    
    // Close modals when clicking outside
    if (scheduleMaintenanceModal) {
        scheduleMaintenanceModal.addEventListener('click', (e) => {
            if (e.target === scheduleMaintenanceModal) {
                closeScheduleModal();
            }
        });
    }
    if (completeMaintenanceModal) {
        completeMaintenanceModal.addEventListener('click', (e) => {
            if (e.target === completeMaintenanceModal) {
                closeCompleteModal();
            }
        });
    }
    if (viewMaintenanceModal) {
        viewMaintenanceModal.addEventListener('click', (e) => {
            if (e.target === viewMaintenanceModal) {
                closeViewModal();
            }
        });
    }
    
    // Maintenance form handlers
    if (scheduleMaintenanceForm) {
        scheduleMaintenanceForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const assetId = document.getElementById('scheduleAssetId').value;
            const editId = scheduleMaintenanceForm.dataset.editId;
            const maintenanceData = {
                task: document.getElementById('maintenanceTask').value.trim(),
                scheduledDate: document.getElementById('maintenanceScheduledDate').value,
                recurrence: document.getElementById('maintenanceRecurrence').value,
                notes: document.getElementById('maintenanceNotes').value.trim()
            };
            if (editId) {
                try {
                    const result = await apiCall(`/maintenance/${editId}`, {
                        method: 'PUT',
                        body: JSON.stringify(maintenanceData)
                    });
                    if (result.success) {
                        showSuccess('Maintenance updated successfully!');
                        closeScheduleModal();
                        delete scheduleMaintenanceForm.dataset.editId;
                        await loadAssets();
                        await loadScheduledMaintenance();
                    }
                } catch (error) {
                    showError('Failed to update maintenance: ' + error.message);
                }
            } else {
                await scheduleMaintenance(assetId, maintenanceData);
            }
        });
    }
    
    if (completeMaintenanceForm) {
        completeMaintenanceForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const maintenanceId = document.getElementById('completeMaintenanceId').value;
            const completedNotes = document.getElementById('completedNotes').value.trim();
            const files = document.getElementById('maintenanceDocuments').files;
            await completeMaintenance(maintenanceId, completedNotes, files);
        });
    }
});

// Maintenance Functions

// Open schedule maintenance modal
function openScheduleModal(assetId) {
    if (!scheduleMaintenanceModal || !scheduleMaintenanceForm) return;
    const assetIdInput = document.getElementById('scheduleAssetId');
    if (assetIdInput) assetIdInput.value = assetId;
    scheduleMaintenanceForm.reset();
    scheduleMaintenanceModal.classList.add('active');
}

// Close schedule maintenance modal
function closeScheduleModal() {
    if (!scheduleMaintenanceModal || !scheduleMaintenanceForm) return;
    scheduleMaintenanceModal.classList.remove('active');
    scheduleMaintenanceForm.reset();
}

// Schedule maintenance
async function scheduleMaintenance(assetId, maintenanceData) {
    try {
        const result = await apiCall(`/assets/${assetId}/maintenance`, {
            method: 'POST',
            body: JSON.stringify(maintenanceData)
        });
        
        if (result.success) {
            showSuccess('Maintenance scheduled successfully!');
            closeScheduleModal();
            await loadAssets();
            await loadScheduledMaintenance();
        }
    } catch (error) {
        showError('Failed to schedule maintenance: ' + error.message);
    }
}

// Open complete maintenance modal
async function openCompleteModal(maintenanceId) {
    try {
        // Get maintenance details from scheduled list
        const maintenance = scheduledMaintenance.find(m => m.id === maintenanceId);
        if (!maintenance) {
            showError('Maintenance record not found');
            return;
        }
        
        document.getElementById('completeMaintenanceId').value = maintenanceId;
        document.getElementById('completeTaskName').textContent = maintenance.task;
        document.getElementById('completeScheduledDate').textContent = formatDate(maintenance.scheduledDate);
        document.getElementById('completedNotes').value = '';
        document.getElementById('maintenanceDocuments').value = '';
        
        completeMaintenanceModal.classList.add('active');
    } catch (error) {
        showError('Failed to load maintenance: ' + error.message);
    }
}

// Close complete maintenance modal
function closeCompleteModal() {
    if (!completeMaintenanceModal || !completeMaintenanceForm) return;
    completeMaintenanceModal.classList.remove('active');
    completeMaintenanceForm.reset();
}

// Complete maintenance with file upload
async function completeMaintenance(maintenanceId, completedNotes, files) {
    try {
        const formData = new FormData();
        formData.append('completedNotes', completedNotes);
        
        if (files && files.length > 0) {
            for (let i = 0; i < files.length; i++) {
                formData.append('documents', files[i]);
            }
        }
        
        const response = await fetch(`${API_BASE_URL}/maintenance/${maintenanceId}/complete`, {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || 'Failed to complete maintenance');
        }
        
        if (result.success) {
            showSuccess('Maintenance marked as completed!');
            closeCompleteModal();
            await loadAssets();
            await loadScheduledMaintenance();
        }
    } catch (error) {
        showError('Failed to complete maintenance: ' + error.message);
    }
}

// View maintenance history
async function openMaintenanceHistory(assetId) {
    try {
        const maintenance = await apiCall(`/assets/${assetId}/maintenance`);
        const asset = allAssets.find(a => a.id === assetId);
        
        const scheduled = maintenance.filter(m => m.status === 'scheduled');
        const completed = maintenance.filter(m => m.status === 'completed');
        
        let html = `<h3 style="margin-bottom: 15px;">${escapeHtml(asset ? asset.name : 'Asset')} - Maintenance History</h3>`;
        
        if (scheduled.length > 0) {
            html += `<h4 style="margin-top: 20px; margin-bottom: 10px; color: var(--warning-color);">Scheduled (${scheduled.length})</h4>`;
            html += scheduled.map(m => `
                <div class="maintenance-history-item scheduled">
                    <div class="history-item-header">
                        <strong>${escapeHtml(m.task)}</strong>
                        <span class="history-date">${formatDate(m.scheduledDate)}</span>
                    </div>
                    ${m.notes ? `<div class="history-notes">${escapeHtml(m.notes)}</div>` : ''}
                    ${m.recurrence !== 'none' ? `<div class="history-recurrence">Recurrence: ${m.recurrence}</div>` : ''}
                </div>
            `).join('');
        }
        
        if (completed.length > 0) {
            html += `<h4 style="margin-top: 20px; margin-bottom: 10px; color: var(--success-color);">Completed (${completed.length})</h4>`;
            html += completed.map(m => `
                <div class="maintenance-history-item completed">
                    <div class="history-item-header">
                        <strong>${escapeHtml(m.task)}</strong>
                        <span class="history-date">Completed: ${formatDate(m.completedDate)}</span>
                    </div>
                    ${m.scheduledDate ? `<div class="history-info">Scheduled: ${formatDate(m.scheduledDate)}</div>` : ''}
                    ${m.completedNotes ? `<div class="history-notes">${escapeHtml(m.completedNotes)}</div>` : ''}
                    ${m.documents && m.documents.length > 0 ? `
                        <div class="history-documents">
                            <strong>Documents:</strong>
                            <ul>
                                ${m.documents.map(doc => `
                                    <li>
                                        <a href="${doc.path}" target="_blank" rel="noopener noreferrer">
                                            ${escapeHtml(doc.originalName)}
                                        </a>
                                        <small>(${formatDate(doc.uploadedAt)})</small>
                                    </li>
                                `).join('')}
                            </ul>
                        </div>
                    ` : ''}
                </div>
            `).join('');
        }
        
        if (scheduled.length === 0 && completed.length === 0) {
            html = '<p class="empty-state">No maintenance records for this asset.</p>';
        }
        
        maintenanceHistoryContent.innerHTML = html;
        viewMaintenanceModal.classList.add('active');
    } catch (error) {
        showError('Failed to load maintenance history: ' + error.message);
    }
}

// Close view maintenance modal
function closeViewModal() {
    if (!viewMaintenanceModal) return;
    viewMaintenanceModal.classList.remove('active');
}

// Delete maintenance
async function deleteMaintenance(maintenanceId) {
    if (!confirm('Are you sure you want to delete this maintenance record?')) {
        return;
    }
    
    try {
        const result = await apiCall(`/maintenance/${maintenanceId}`, {
            method: 'DELETE'
        });
        
        if (result.success) {
            showSuccess('Maintenance record deleted successfully!');
            await loadAssets();
            await loadScheduledMaintenance();
        }
    } catch (error) {
        showError('Failed to delete maintenance: ' + error.message);
    }
}

// Edit scheduled maintenance
async function editScheduledMaintenance(maintenanceId) {
    const maintenance = scheduledMaintenance.find(m => m.id === maintenanceId);
    if (!maintenance) {
        showError('Maintenance record not found');
        return;
    }
    
    // For now, we'll use the schedule modal for editing
    document.getElementById('scheduleAssetId').value = maintenance.assetId;
    document.getElementById('maintenanceTask').value = maintenance.task;
    document.getElementById('maintenanceScheduledDate').value = maintenance.scheduledDate.split('T')[0];
    document.getElementById('maintenanceRecurrence').value = maintenance.recurrence || 'none';
    document.getElementById('maintenanceNotes').value = maintenance.notes || '';
    
    // Store maintenance ID for update
    scheduleMaintenanceForm.dataset.editId = maintenanceId;
    
    scheduleMaintenanceModal.classList.add('active');
}

// Make functions available globally for onclick handlers
window.openEditModal = openEditModal;
window.deleteAsset = deleteAsset;
window.openScheduleModal = openScheduleModal;
window.openCompleteModal = openCompleteModal;
window.openMaintenanceHistory = openMaintenanceHistory;
window.deleteMaintenance = deleteMaintenance;
window.editScheduledMaintenance = editScheduledMaintenance;
