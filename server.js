require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

//Middleware
app.use(cors());
app.use(express.json());

//User Schema
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Tên không được để trống'],
        minlength: [2, 'Tên phải có ít nhất 2 ký tự'],
        trim: true
    },
    age: {
        type: Number,
        required: [true, 'Tuổi không được để trống'],
        min: [0, 'Tuổi phải >= 0'],
        validate: {
            validator: Number.isInteger,
            message: 'Tuổi phải là số nguyên'
        }
    },
    email: {
        type: String,
        required: [true, 'Email không được để trống'],
        match: [/^\S+@\S+\.\S+$/, 'Email không hợp lệ'],
        trim: true,
        unique: true,
        lowercase: true
    },
    address: {
        type: String,
        trim: true
    }
});

const User = mongoose.model('User', userSchema);
//Comments
//API Endpoints

//GET /api/users?page=1&limit=5&search=Nguyen
app.get('/api/users', async (req, res) => {
    try {
        let page = Number(req.query.page);
        let limit = Number(req.query.limit);

        if (!Number.isInteger(page) || page < 1) {
            page = 1;
        }

        if (!Number.isInteger(limit) || limit < 1) {
            limit = 5;
        }

        if (limit > 100) {
            limit = 100;
        }

        const search = (req.query.search || "").trim();

        const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        const filter = search ? {
            $or: [
                { name: { $regex: safeSearch, $options: "i" } },
                { email: { $regex: safeSearch, $options: "i" } },
                { address: { $regex: safeSearch, $options: "i" } }
            ]
        } : {};

        const skip = (page - 1) * limit;

        const [users, total] = await Promise.all([
            User.find(filter).skip(skip).limit(limit),
            User.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(total / limit);

        res.json({
            page,
            limit,
            total,
            totalPages,
            data: users
        });

    } catch (err) {
        res.status(500).json({
            error: 'Lỗi server khi lấy danh sách người dùng',
            details: err.message
        });
    }
});

//POST /api/users
app.post('/api/users', async (req, res) => {
    try {
        const { name, age, email, address } = req.body;

        const newUser = await User.create({
            name: typeof name === 'string' ? name.trim() : name,
            age,
            email: typeof email === 'string' ? email.trim().toLowerCase() : email,
            address: typeof address === 'string' ? address.trim() : address
        });

        res.status(201).json({
            message: 'Tạo người dùng thành công',
            data: newUser
        });

    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({
                error: 'Email đã tồn tại'
            });
        }

        if (err.name === 'ValidationError' || err.name === 'CastError') {
            return res.status(400).json({
                error: err.message
            });
        }

        res.status(500).json({
            error: 'Lỗi server khi tạo người dùng',
            details: err.message
        });
    }
});

//PUT /api/users/:id
app.put('/api/users/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                error: 'ID không hợp lệ'
            });
        }

        const updateData = {};

        if (req.body.name !== undefined && req.body.name !== null) {
            updateData.name = typeof req.body.name === 'string'
                ? req.body.name.trim()
                : req.body.name;
        }

        if (req.body.age !== undefined && req.body.age !== null) {
            updateData.age = req.body.age;
        }

        if (req.body.email !== undefined && req.body.email !== null) {
            updateData.email = typeof req.body.email === 'string'
                ? req.body.email.trim().toLowerCase()
                : req.body.email;
        }

        if (req.body.address !== undefined && req.body.address !== null) {
            updateData.address = typeof req.body.address === 'string'
                ? req.body.address.trim()
                : req.body.address;
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                error: 'Không có dữ liệu để cập nhật'
            });
        }

        const updatedUser = await User.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({
                error: 'Không tìm thấy người dùng'
            });
        }

        res.json({
            message: 'Cập nhật người dùng thành công',
            data: updatedUser
        });

    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({
                error: 'Email đã tồn tại'
            });
        }

        if (err.name === 'ValidationError' || err.name === 'CastError') {
            return res.status(400).json({
                error: err.message
            });
        }

        res.status(500).json({
            error: 'Lỗi server khi cập nhật người dùng',
            details: err.message
        });
    }
});

//DELETE /api/users/:id
app.delete('/api/users/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                error: 'ID không hợp lệ'
            });
        }

        const deletedUser = await User.findByIdAndDelete(id);

        if (!deletedUser) {
            return res.status(404).json({
                error: 'Không tìm thấy người dùng'
            });
        }

        res.json({
            message: 'Xóa người dùng thành công'
        });

    } catch (err) {
        res.status(500).json({
            error: 'Lỗi server khi xóa người dùng',
            details: err.message
        });
    }
});

//Connect MongoDB and Start Server using dotenv
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("Connected to MongoDB");

        app.listen(3001, () => {
            console.log('Server is running on http://localhost:3001');
        });
    })
    .catch((err) => {
        console.error("MongoDB Error:", err);
    });
