const { User, sequelize } = require('./db');
const bcrypt = require('bcrypt');

async function createAdmin() {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connection established successfully.');

    // Sync database (without altering/dropping existing tables)
    await sequelize.sync();

    const email = 'rdify03@gmail.com';
    const password = 'rdify1234';
    const hashedPassword = await bcrypt.hash(password, 10);

    const [user, created] = await User.findOrCreate({
      where: { email },
      defaults: {
        name: 'Admin',
        password: hashedPassword,
        role: 'Admin',
        avatar: 'A',
        bio: 'Platform Administrator'
      }
    });

    if (created) {
      console.log(`Successfully created admin user: ${user.name} (${user.email})`);
    } else {
      // Update existing user to admin with new password
      user.name = 'Admin';
      user.password = hashedPassword;
      user.role = 'Admin';
      await user.save();
      console.log(`Successfully updated existing user ${user.email} to Admin and reset password.`);
    }
  } catch (err) {
    console.error('Error creating admin:', err);
  } finally {
    process.exit();
  }
}

createAdmin();
