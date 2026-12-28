import readline from "readline";
import bcrypt from "bcryptjs";
import pool from "../config/db.js";

function prompt(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    if (hidden) {
      rl.stdoutMuted = true;
      rl._writeToOutput = function (str) {
        if (rl.stdoutMuted) {
          if (str.includes("\n") || str.includes("\r")) rl.output.write("\n");
        } else {
          rl.output.write(str);
        }
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

try {
  const name = process.env.ADMIN_NAME || (await prompt("Full Name: "));
  const email = (process.env.ADMIN_EMAIL || (await prompt("Email: "))).toLowerCase();
  const password = process.env.ADMIN_PASSWORD || (await prompt("Password (min 8 chars, hidden): ", true));

  if (!name || !email || !password || password.length < 8) {
    console.error("Invalid input: name, email, and password (min 8 chars) are required.");
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'super_admin', 1)`,
    [name, email, hash]
  );
  console.log(`Super Admin created with id=${result.insertId}, email=${email}`);
} catch (err) {
  console.error("Failed to create Super Admin:", err.message);
  process.exit(1);
} finally {
  await pool.end();
}
