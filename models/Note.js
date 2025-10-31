const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
    email: { 
        type: String, 
        required: true 
    },
    title: { 
        type: String, 
        required: true 
    },
    description: { 
        type: String, 
        required: true 
    }
}, { 
    timestamps: true 
});

// Fix for OverwriteModelError - check if model exists before compiling
module.exports = mongoose.models.Note || mongoose.model('Note', noteSchema);