const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_FILE = path.join(__dirname, 'data.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));
app.use('/uploads', express.static(UPLOADS_DIR));

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        try {
            await fs.mkdir(UPLOADS_DIR, { recursive: true });
            cb(null, UPLOADS_DIR);
        } catch (error) {
            cb(error);
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Initialize data file and uploads directory
async function initDataFile() {
    try {
        await fs.access(DATA_FILE);
    } catch {
        const defaultData = {
            assets: [],
            maintenance: []
        };
        await fs.writeFile(DATA_FILE, JSON.stringify(defaultData, null, 2));
    }
    
    // Ensure uploads directory exists
    try {
        await fs.mkdir(UPLOADS_DIR, { recursive: true });
    } catch (error) {
        console.error('Error creating uploads directory:', error);
    }
}

// Read data from file
async function readData() {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading data:', error);
        return { assets: [], maintenance: [] };
    }
}

// Write data to file
async function writeData(data) {
    try {
        await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing data:', error);
        return false;
    }
}

// ==================== ASSET ROUTES ====================

// Get all assets
app.get('/api/assets', async (req, res) => {
    try {
        const data = await readData();
        res.json(data.assets);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Get single asset
app.get('/api/assets/:id', async (req, res) => {
    try {
        const data = await readData();
        const asset = data.assets.find(a => a.id === req.params.id);
        
        if (!asset) {
            return res.status(404).json({ error: 'Asset not found' });
        }
        
        res.json(asset);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Create asset
app.post('/api/assets', async (req, res) => {
    try {
        const { name, category, location, purchaseDate, purchasePrice, warrantyExpiry, serialNumber, notes } = req.body;
        const data = await readData();
        
        if (!name || !category) {
            return res.status(400).json({ error: 'Name and category are required' });
        }
        
        const newAsset = {
            id: Date.now().toString(),
            name,
            category: category || 'Other',
            location: location || '',
            purchaseDate: purchaseDate || '',
            purchasePrice: purchasePrice || '',
            warrantyExpiry: warrantyExpiry || '',
            serialNumber: serialNumber || '',
            notes: notes || '',
            dateAdded: new Date().toISOString(),
            lastUpdated: new Date().toISOString()
        };
        
        data.assets.push(newAsset);
        await writeData(data);
        
        res.json({ success: true, asset: newAsset });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Update asset
app.put('/api/assets/:id', async (req, res) => {
    try {
        const { name, category, location, purchaseDate, purchasePrice, warrantyExpiry, serialNumber, notes } = req.body;
        const data = await readData();
        
        const asset = data.assets.find(a => a.id === req.params.id);
        if (!asset) {
            return res.status(404).json({ error: 'Asset not found' });
        }
        
        // Update fields
        if (name !== undefined) asset.name = name;
        if (category !== undefined) asset.category = category;
        if (location !== undefined) asset.location = location;
        if (purchaseDate !== undefined) asset.purchaseDate = purchaseDate;
        if (purchasePrice !== undefined) asset.purchasePrice = purchasePrice;
        if (warrantyExpiry !== undefined) asset.warrantyExpiry = warrantyExpiry;
        if (serialNumber !== undefined) asset.serialNumber = serialNumber;
        if (notes !== undefined) asset.notes = notes;
        
        asset.lastUpdated = new Date().toISOString();
        
        await writeData(data);
        res.json({ success: true, asset });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete asset
app.delete('/api/assets/:id', async (req, res) => {
    try {
        const data = await readData();
        const assetIndex = data.assets.findIndex(a => a.id === req.params.id);
        
        if (assetIndex === -1) {
            return res.status(404).json({ error: 'Asset not found' });
        }
        
        data.assets.splice(assetIndex, 1);
        await writeData(data);
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== MAINTENANCE ROUTES ====================

// Get all maintenance records for an asset
app.get('/api/assets/:assetId/maintenance', async (req, res) => {
    try {
        const data = await readData();
        const maintenance = (data.maintenance || []).filter(m => m.assetId === req.params.assetId);
        res.json(maintenance);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all scheduled maintenance
app.get('/api/maintenance/scheduled', async (req, res) => {
    try {
        const data = await readData();
        const scheduled = (data.maintenance || []).filter(m => m.status === 'scheduled');
        res.json(scheduled);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Schedule maintenance
app.post('/api/assets/:assetId/maintenance', async (req, res) => {
    try {
        const { task, scheduledDate, notes, recurrence } = req.body;
        const data = await readData();
        
        // Verify asset exists
        const asset = data.assets.find(a => a.id === req.params.assetId);
        if (!asset) {
            return res.status(404).json({ error: 'Asset not found' });
        }
        
        if (!task || !scheduledDate) {
            return res.status(400).json({ error: 'Task and scheduled date are required' });
        }
        
        const newMaintenance = {
            id: Date.now().toString(),
            assetId: req.params.assetId,
            task,
            scheduledDate,
            notes: notes || '',
            recurrence: recurrence || 'none', // none, monthly, quarterly, yearly
            status: 'scheduled',
            completedDate: '',
            completedNotes: '',
            documents: [],
            dateCreated: new Date().toISOString(),
            lastUpdated: new Date().toISOString()
        };
        
        if (!data.maintenance) {
            data.maintenance = [];
        }
        
        data.maintenance.push(newMaintenance);
        await writeData(data);
        
        res.json({ success: true, maintenance: newMaintenance });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Complete maintenance with optional document upload
app.post('/api/maintenance/:id/complete', upload.array('documents', 5), async (req, res) => {
    try {
        const { completedNotes } = req.body;
        const data = await readData();
        
        const maintenance = (data.maintenance || []).find(m => m.id === req.params.id);
        if (!maintenance) {
            return res.status(404).json({ error: 'Maintenance record not found' });
        }
        
        // Handle uploaded files
        const uploadedFiles = [];
        if (req.files && req.files.length > 0) {
            req.files.forEach(file => {
                uploadedFiles.push({
                    filename: file.filename,
                    originalName: file.originalname,
                    path: `/uploads/${file.filename}`,
                    uploadedAt: new Date().toISOString()
                });
            });
        }
        
        // If recurring, create a new scheduled maintenance for the next occurrence
        if (maintenance.recurrence && maintenance.recurrence !== 'none') {
            // Calculate next scheduled date based on recurrence
            const currentDate = new Date(maintenance.scheduledDate);
            let nextDate = new Date(currentDate);
            
            switch (maintenance.recurrence) {
                case 'monthly':
                    nextDate.setMonth(nextDate.getMonth() + 1);
                    break;
                case 'quarterly':
                    nextDate.setMonth(nextDate.getMonth() + 3);
                    break;
                case 'yearly':
                    nextDate.setFullYear(nextDate.getFullYear() + 1);
                    break;
            }
            
            // Create new scheduled maintenance record
            const newScheduledMaintenance = {
                id: Date.now().toString(),
                assetId: maintenance.assetId,
                task: maintenance.task,
                scheduledDate: nextDate.toISOString().split('T')[0],
                notes: maintenance.notes || '',
                recurrence: maintenance.recurrence,
                status: 'scheduled',
                completedDate: '',
                completedNotes: '',
                documents: [],
                dateCreated: new Date().toISOString(),
                lastUpdated: new Date().toISOString()
            };
            
            data.maintenance.push(newScheduledMaintenance);
        }
        
        // Create a completed record (copy of the original)
        const completedMaintenance = {
            ...maintenance,
            status: 'completed',
            completedDate: new Date().toISOString(),
            completedNotes: completedNotes || '',
            documents: uploadedFiles.length > 0 ? uploadedFiles : (maintenance.documents || [])
        };
        
        // If recurring, keep the original as completed, otherwise replace it
        if (maintenance.recurrence && maintenance.recurrence !== 'none') {
            // Update the original to completed status
            maintenance.status = 'completed';
            maintenance.completedDate = new Date().toISOString();
            maintenance.completedNotes = completedNotes || '';
            if (uploadedFiles.length > 0) {
                maintenance.documents = (maintenance.documents || []).concat(uploadedFiles);
            }
            maintenance.lastUpdated = new Date().toISOString();
        } else {
            // Non-recurring: replace the original with completed version
            const index = data.maintenance.findIndex(m => m.id === req.params.id);
            if (index !== -1) {
                data.maintenance[index] = completedMaintenance;
            }
        }
        
        await writeData(data);
        res.json({ success: true, maintenance: completedMaintenance });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Add documents to existing maintenance record
app.post('/api/maintenance/:id/documents', upload.array('documents', 5), async (req, res) => {
    try {
        const data = await readData();
        const maintenance = (data.maintenance || []).find(m => m.id === req.params.id);
        
        if (!maintenance) {
            return res.status(404).json({ error: 'Maintenance record not found' });
        }
        
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No files uploaded' });
        }
        
        const uploadedFiles = req.files.map(file => ({
            filename: file.filename,
            originalName: file.originalname,
            path: `/uploads/${file.filename}`,
            uploadedAt: new Date().toISOString()
        }));
        
        if (!maintenance.documents) {
            maintenance.documents = [];
        }
        
        maintenance.documents = maintenance.documents.concat(uploadedFiles);
        maintenance.lastUpdated = new Date().toISOString();
        
        await writeData(data);
        res.json({ success: true, maintenance });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Update maintenance
app.put('/api/maintenance/:id', async (req, res) => {
    try {
        const { task, scheduledDate, notes, recurrence } = req.body;
        const data = await readData();
        
        const maintenance = (data.maintenance || []).find(m => m.id === req.params.id);
        if (!maintenance) {
            return res.status(404).json({ error: 'Maintenance record not found' });
        }
        
        if (maintenance.status === 'completed') {
            return res.status(400).json({ error: 'Cannot update completed maintenance' });
        }
        
        if (task !== undefined) maintenance.task = task;
        if (scheduledDate !== undefined) maintenance.scheduledDate = scheduledDate;
        if (notes !== undefined) maintenance.notes = notes;
        if (recurrence !== undefined) maintenance.recurrence = recurrence;
        maintenance.lastUpdated = new Date().toISOString();
        
        await writeData(data);
        res.json({ success: true, maintenance });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete maintenance
app.delete('/api/maintenance/:id', async (req, res) => {
    try {
        const data = await readData();
        const maintenanceIndex = (data.maintenance || []).findIndex(m => m.id === req.params.id);
        
        if (maintenanceIndex === -1) {
            return res.status(404).json({ error: 'Maintenance record not found' });
        }
        
        // Delete associated files
        const maintenance = data.maintenance[maintenanceIndex];
        if (maintenance.documents && maintenance.documents.length > 0) {
            for (const doc of maintenance.documents) {
                try {
                    await fs.unlink(path.join(UPLOADS_DIR, doc.filename));
                } catch (error) {
                    console.error('Error deleting file:', error);
                }
            }
        }
        
        data.maintenance.splice(maintenanceIndex, 1);
        await writeData(data);
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Get local IP address
function getLocalIP() {
    const os = require('os');
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

// Start server
async function startServer() {
    await initDataFile();
    const localIP = getLocalIP();
    app.listen(PORT, HOST, () => {
        console.log('='.repeat(60));
        console.log(`Home Asset Management Server is running!`);
        console.log('='.repeat(60));
        console.log(`Local access:    http://localhost:${PORT}`);
        console.log(`Network access:  http://${localIP}:${PORT}`);
        console.log(`API endpoint:    http://${localIP}:${PORT}/api`);
        console.log('='.repeat(60));
    });
}

startServer();
