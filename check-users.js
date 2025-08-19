const mongoose = require('mongoose');
const User = require('./src/models/User');

mongoose.connect('mongodb://localhost:27017/calendly-clone', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
}).then(async () => {
    console.log('Connected to MongoDB');
    const users = await User.find({}, 'email _id accountStatus');
    console.log('Available users:');
    users.forEach(user => {
        console.log(`ID: ${user._id}, Email: ${user.email}, Status: ${user.accountStatus}`);
    });
    process.exit(0);
}).catch(err => {
    console.error('Database connection error:', err);
    process.exit(1);
});
