const { User, sequelize } = require('./db');

async function promoteUser() {
  const email = process.argv[2];

  if (!email) {
    console.error('❌ Error: Please specify an email address to promote.');
    console.error('Usage: node promote.js <email>');
    process.exit(1);
  }

  try {
    console.log(`Connecting to database and looking for user: ${email}...`);
    await sequelize.authenticate();

    const user = await User.findOne({ where: { email } });
    if (!user) {
      console.error(`❌ Error: User with email "${email}" was not found in the database.`);
      console.error('Please make sure the user has signed in at least once via Google Sign-In.');
      process.exit(1);
    }

    user.role = 'Admin';
    await user.save();

    console.log('\n================================================================');
    console.log(`🎉 SUCCESS: User "${user.name}" (${user.email}) has been promoted to Admin!`);
    console.log('================================================================\n');

  } catch (err) {
    console.error('❌ Database error:', err.message);
  } finally {
    process.exit();
  }
}

promoteUser();
