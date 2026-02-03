const request = require('supertest');
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');

// Create a test server instance
function createTestServer() {
    const app = express();
    const TEST_DATA_FILE = path.join(__dirname, '..', 'test-data.json');
    const TEST_UPLOADS_DIR = path.join(__dirname, '..', 'test-uploads');

    // Middleware
    app.use(cors());
    app.use(bodyParser.json());
    
    // Configure multer for file uploads
    const storage = multer.diskStorage({
        destination: async (req, file, cb) => {
            try {
                await fs.mkdir(TEST_UPLOADS_DIR, { recursive: true });
                cb(null, TEST_UPLOADS_DIR);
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
        limits: { fileSize: 10 * 1024 * 1024 }
    });

    // Initialize test data file
    async function initDataFile() {
        try {
            await fs.access(TEST_DATA_FILE);
        } catch {
            const defaultData = {
                assets: [],
                maintenance: []
            };
            await fs.writeFile(TEST_DATA_FILE, JSON.stringify(defaultData, null, 2));
        }
    }

    // Read data from file
    async function readData() {
        try {
            const data = await fs.readFile(TEST_DATA_FILE, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            return { assets: [], maintenance: [] };
        }
    }

    // Write data to file
    async function writeData(data) {
        try {
            await fs.writeFile(TEST_DATA_FILE, JSON.stringify(data, null, 2));
            return true;
        } catch (error) {
            return false;
        }
    }

    // ==================== ASSET ROUTES ====================

    app.get('/api/assets', async (req, res) => {
        try {
            const data = await readData();
            res.json(data.assets);
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });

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

    app.put('/api/assets/:id', async (req, res) => {
        try {
            const { name, category, location, purchaseDate, purchasePrice, warrantyExpiry, serialNumber, notes } = req.body;
            const data = await readData();
            
            const asset = data.assets.find(a => a.id === req.params.id);
            if (!asset) {
                return res.status(404).json({ error: 'Asset not found' });
            }
            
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

    app.get('/api/assets/:assetId/maintenance', async (req, res) => {
        try {
            const data = await readData();
            const maintenance = (data.maintenance || []).filter(m => m.assetId === req.params.assetId);
            res.json(maintenance);
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });

    app.get('/api/maintenance/scheduled', async (req, res) => {
        try {
            const data = await readData();
            const scheduled = (data.maintenance || []).filter(m => m.status === 'scheduled');
            res.json(scheduled);
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });

    app.post('/api/assets/:assetId/maintenance', async (req, res) => {
        try {
            const { task, scheduledDate, notes, recurrence } = req.body;
            const data = await readData();
            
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
                recurrence: recurrence || 'none',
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

    app.post('/api/maintenance/:id/complete', upload.array('documents', 5), async (req, res) => {
        try {
            const { completedNotes } = req.body;
            const data = await readData();
            
            const maintenance = (data.maintenance || []).find(m => m.id === req.params.id);
            if (!maintenance) {
                return res.status(404).json({ error: 'Maintenance record not found' });
            }
            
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
            
            maintenance.status = 'completed';
            maintenance.completedDate = new Date().toISOString();
            maintenance.completedNotes = completedNotes || '';
            if (uploadedFiles.length > 0) {
                maintenance.documents = (maintenance.documents || []).concat(uploadedFiles);
            }
            maintenance.lastUpdated = new Date().toISOString();
            
            await writeData(data);
            res.json({ success: true, maintenance });
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });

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

    app.delete('/api/maintenance/:id', async (req, res) => {
        try {
            const data = await readData();
            const maintenanceIndex = (data.maintenance || []).findIndex(m => m.id === req.params.id);
            
            if (maintenanceIndex === -1) {
                return res.status(404).json({ error: 'Maintenance record not found' });
            }
            
            data.maintenance.splice(maintenanceIndex, 1);
            await writeData(data);
            
            res.json({ success: true });
        } catch (error) {
            res.status(500).json({ error: 'Server error' });
        }
    });

    // Initialize on creation
    initDataFile();

    return app;
}

describe('Home Asset Management API', () => {
    let app;
    let testAssetId;
    let testMaintenanceId;

    beforeAll(async () => {
        app = createTestServer();
        // Initialize test data
        const testData = {
            assets: [],
            maintenance: []
        };
        await fs.writeFile(
            path.join(__dirname, '..', 'test-data.json'),
            JSON.stringify(testData, null, 2)
        );
    });

    afterAll(async () => {
        // Clean up test files
        try {
            await fs.unlink(path.join(__dirname, '..', 'test-data.json'));
        } catch (error) {
            // File might not exist
        }
        
        // Clean up test uploads directory
        try {
            const testUploadsDir = path.join(__dirname, '..', 'test-uploads');
            const files = await fs.readdir(testUploadsDir);
            for (const file of files) {
                await fs.unlink(path.join(testUploadsDir, file));
            }
            await fs.rmdir(testUploadsDir);
        } catch (error) {
            // Directory might not exist or be empty
        }
    });

    describe('Asset Endpoints', () => {
        describe('POST /api/assets', () => {
            it('should create a new asset with required fields', async () => {
                const response = await request(app)
                    .post('/api/assets')
                    .send({
                        name: 'Test Refrigerator',
                        category: 'Appliances'
                    });

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.asset.name).toBe('Test Refrigerator');
                expect(response.body.asset.category).toBe('Appliances');
                expect(response.body.asset.id).toBeDefined();
                testAssetId = response.body.asset.id;
            });

            it('should reject asset creation without name', async () => {
                const response = await request(app)
                    .post('/api/assets')
                    .send({
                        category: 'Appliances'
                    });

                expect(response.status).toBe(400);
                expect(response.body.error).toBe('Name and category are required');
            });

            it('should reject asset creation without category', async () => {
                const response = await request(app)
                    .post('/api/assets')
                    .send({
                        name: 'Test Item'
                    });

                expect(response.status).toBe(400);
                expect(response.body.error).toBe('Name and category are required');
            });

            it('should create asset with all optional fields', async () => {
                const response = await request(app)
                    .post('/api/assets')
                    .send({
                        name: 'Test Car',
                        category: 'Vehicles',
                        location: 'Garage',
                        purchaseDate: '2024-01-01',
                        purchasePrice: '25000',
                        warrantyExpiry: '2027-01-01',
                        serialNumber: 'SN123456',
                        notes: 'Test notes'
                    });

                expect(response.status).toBe(200);
                expect(response.body.asset.location).toBe('Garage');
                expect(response.body.asset.purchasePrice).toBe('25000');
                expect(response.body.asset.serialNumber).toBe('SN123456');
            });
        });

        describe('GET /api/assets', () => {
            it('should return all assets', async () => {
                const response = await request(app)
                    .get('/api/assets');

                expect(response.status).toBe(200);
                expect(Array.isArray(response.body)).toBe(true);
                expect(response.body.length).toBeGreaterThan(0);
            });
        });

        describe('GET /api/assets/:id', () => {
            it('should return a specific asset', async () => {
                const response = await request(app)
                    .get(`/api/assets/${testAssetId}`);

                expect(response.status).toBe(200);
                expect(response.body.id).toBe(testAssetId);
                expect(response.body.name).toBe('Test Refrigerator');
            });

            it('should return 404 for non-existent asset', async () => {
                const response = await request(app)
                    .get('/api/assets/nonexistent');

                expect(response.status).toBe(404);
                expect(response.body.error).toBe('Asset not found');
            });
        });

        describe('PUT /api/assets/:id', () => {
            it('should update an existing asset', async () => {
                const response = await request(app)
                    .put(`/api/assets/${testAssetId}`)
                    .send({
                        name: 'Updated Refrigerator',
                        location: 'Kitchen'
                    });

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.asset.name).toBe('Updated Refrigerator');
                expect(response.body.asset.location).toBe('Kitchen');
            });

            it('should return 404 for non-existent asset', async () => {
                const response = await request(app)
                    .put('/api/assets/nonexistent')
                    .send({
                        name: 'Test'
                    });

                expect(response.status).toBe(404);
                expect(response.body.error).toBe('Asset not found');
            });
        });

        describe('DELETE /api/assets/:id', () => {
            it('should delete an asset', async () => {
                // Create a new asset to delete
                const createResponse = await request(app)
                    .post('/api/assets')
                    .send({
                        name: 'Asset to Delete',
                        category: 'Other'
                    });
                
                const deleteId = createResponse.body.asset.id;

                const response = await request(app)
                    .delete(`/api/assets/${deleteId}`);

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);

                // Verify it's deleted
                const getResponse = await request(app)
                    .get(`/api/assets/${deleteId}`);
                
                expect(getResponse.status).toBe(404);
            });

            it('should return 404 for non-existent asset', async () => {
                const response = await request(app)
                    .delete('/api/assets/nonexistent');

                expect(response.status).toBe(404);
                expect(response.body.error).toBe('Asset not found');
            });
        });
    });

    describe('Maintenance Endpoints', () => {
        describe('POST /api/assets/:assetId/maintenance', () => {
            it('should create scheduled maintenance', async () => {
                const response = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        task: 'Oil Change',
                        scheduledDate: '2024-12-01',
                        notes: 'Regular maintenance',
                        recurrence: 'monthly'
                    });

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.maintenance.task).toBe('Oil Change');
                expect(response.body.maintenance.status).toBe('scheduled');
                expect(response.body.maintenance.recurrence).toBe('monthly');
                testMaintenanceId = response.body.maintenance.id;
            });

            it('should reject maintenance without task', async () => {
                const response = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        scheduledDate: '2024-12-01'
                    });

                expect(response.status).toBe(400);
                expect(response.body.error).toBe('Task and scheduled date are required');
            });

            it('should reject maintenance without scheduled date', async () => {
                const response = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        task: 'Oil Change'
                    });

                expect(response.status).toBe(400);
                expect(response.body.error).toBe('Task and scheduled date are required');
            });

            it('should return 404 for non-existent asset', async () => {
                const response = await request(app)
                    .post('/api/assets/nonexistent/maintenance')
                    .send({
                        task: 'Test',
                        scheduledDate: '2024-12-01'
                    });

                expect(response.status).toBe(404);
                expect(response.body.error).toBe('Asset not found');
            });
        });

        describe('GET /api/assets/:assetId/maintenance', () => {
            it('should return maintenance for an asset', async () => {
                const response = await request(app)
                    .get(`/api/assets/${testAssetId}/maintenance`);

                expect(response.status).toBe(200);
                expect(Array.isArray(response.body)).toBe(true);
                expect(response.body.length).toBeGreaterThan(0);
            });
        });

        describe('GET /api/maintenance/scheduled', () => {
            it('should return all scheduled maintenance', async () => {
                const response = await request(app)
                    .get('/api/maintenance/scheduled');

                expect(response.status).toBe(200);
                expect(Array.isArray(response.body)).toBe(true);
                expect(response.body.every(m => m.status === 'scheduled')).toBe(true);
            });
        });

        describe('POST /api/maintenance/:id/complete', () => {
            it('should complete non-recurring maintenance', async () => {
                // Create a non-recurring maintenance
                const createResponse = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        task: 'One-time Task',
                        scheduledDate: '2024-12-01',
                        recurrence: 'none'
                    });
                
                const maintenanceId = createResponse.body.maintenance.id;

                const response = await request(app)
                    .post(`/api/maintenance/${maintenanceId}/complete`)
                    .send({
                        completedNotes: 'Task completed successfully'
                    });

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.maintenance.status).toBe('completed');
                expect(response.body.maintenance.completedDate).toBeDefined();
            });

            it('should create next occurrence for recurring maintenance', async () => {
                const response = await request(app)
                    .post(`/api/maintenance/${testMaintenanceId}/complete`)
                    .send({
                        completedNotes: 'Monthly maintenance completed'
                    });

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.maintenance.status).toBe('completed');

                // Check that a new scheduled maintenance was created
                const scheduledResponse = await request(app)
                    .get('/api/maintenance/scheduled');
                
                const nextMaintenance = scheduledResponse.body.find(
                    m => m.task === 'Oil Change' && m.status === 'scheduled'
                );
                expect(nextMaintenance).toBeDefined();
                expect(nextMaintenance.assetId).toBe(testAssetId);
            });

            it('should return 404 for non-existent maintenance', async () => {
                const response = await request(app)
                    .post('/api/maintenance/nonexistent/complete')
                    .send({
                        completedNotes: 'Test'
                    });

                expect(response.status).toBe(404);
                expect(response.body.error).toBe('Maintenance record not found');
            });
        });

        describe('PUT /api/maintenance/:id', () => {
            it('should update scheduled maintenance', async () => {
                // Create maintenance to update
                const createResponse = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        task: 'Update Test',
                        scheduledDate: '2024-12-01'
                    });
                
                const maintenanceId = createResponse.body.maintenance.id;

                const response = await request(app)
                    .put(`/api/maintenance/${maintenanceId}`)
                    .send({
                        task: 'Updated Task',
                        scheduledDate: '2024-12-15'
                    });

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
                expect(response.body.maintenance.task).toBe('Updated Task');
                expect(response.body.maintenance.scheduledDate).toBe('2024-12-15');
            });

            it('should not allow updating completed maintenance', async () => {
                // Create and complete maintenance
                const createResponse = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        task: 'Complete Test',
                        scheduledDate: '2024-12-01'
                    });
                
                const maintenanceId = createResponse.body.maintenance.id;

                await request(app)
                    .post(`/api/maintenance/${maintenanceId}/complete`)
                    .send({ completedNotes: 'Done' });

                const response = await request(app)
                    .put(`/api/maintenance/${maintenanceId}`)
                    .send({
                        task: 'Try to Update'
                    });

                expect(response.status).toBe(400);
                expect(response.body.error).toBe('Cannot update completed maintenance');
            });
        });

        describe('DELETE /api/maintenance/:id', () => {
            it('should delete maintenance', async () => {
                // Create maintenance to delete
                const createResponse = await request(app)
                    .post(`/api/assets/${testAssetId}/maintenance`)
                    .send({
                        task: 'Delete Test',
                        scheduledDate: '2024-12-01'
                    });
                
                const maintenanceId = createResponse.body.maintenance.id;

                const response = await request(app)
                    .delete(`/api/maintenance/${maintenanceId}`);

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
            });

            it('should return 404 for non-existent maintenance', async () => {
                const response = await request(app)
                    .delete('/api/maintenance/nonexistent');

                expect(response.status).toBe(404);
                expect(response.body.error).toBe('Maintenance record not found');
            });
        });
    });
});
