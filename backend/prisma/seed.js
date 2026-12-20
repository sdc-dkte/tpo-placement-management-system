
require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

const departments = [
    { name: "Computer Science and Engineering", code: "CSE" },
    { name: "Artificial Intelligence and Data Science", code: "AIDS" },
    { name: "Computer Science and Engineering (AIML)", code: "AIML" },
    { name: "Electronics and Telecommunication Engineering", code: "ENTC" },
    { name: "Electrical Engineering", code: "ELEC" },
    { name: "Mechanical Engineering", code: "MECH" },
    { name: "Civil Engineering", code: "CIVIL" },
    { name: "Textile Engineering", code: "TEXTILE" },
];

async function main() {
    // 1. Seed Departments
    for (const dept of departments) {
        await prisma.department.upsert({
            where: { code: dept.code },
            update: {},
            create: dept,
        });
    }

    console.log("Departments seeded successfully.");

    const cseDept = await prisma.department.findUnique({
        where: { code: "CSE" },
    });

    // 2. Validate TPO environment variables
    const tpoName = process.env.TPO_NAME?.trim();
    const tpoEmail = process.env.TPO_EMAIL?.trim().toLowerCase();
    const tpoPassword = process.env.TPO_PASSWORD;

    if (!tpoName || !tpoEmail || !tpoPassword) {
        throw new Error(
            "TPO_NAME, TPO_EMAIL and TPO_PASSWORD environment variables are required."
        );
    }

    if (tpoPassword.length < 8) {
        throw new Error("TPO_PASSWORD must contain at least 8 characters.");
    }

    // 3. Seed Initial TPO Account
    const existingTpo = await prisma.user.findUnique({
        where: { email: tpoEmail },
    });

    if (!existingTpo) {
        const passwordHash = await bcrypt.hash(tpoPassword, 12);

        await prisma.user.create({
            data: {
                name: tpoName,
                email: tpoEmail,
                passwordHash,
                role: "TPO",
                mustChangePassword: true,
            },
        });

        console.log(`Initial TPO account created: ${tpoEmail}`);
    } else {
        console.log(
            "TPO account already exists. No changes made."
        );
    }

    // 4. Seed Demo Student Account
    // Only runs when SEED_DEMO_STUDENT=true
    if (process.env.SEED_DEMO_STUDENT === "true") {
        const studentEmail = "student@dkte.ac.in";
        const studentPRN = "24UAD065";
        const studentPassword = studentPRN;

        const studentPasswordHash = await bcrypt.hash(
            studentPassword,
            12
        );

        const existingStudent = await prisma.user.findUnique({
            where: { email: studentEmail },
        });

        if (!existingStudent && cseDept) {
            const studentUser = await prisma.user.create({
                data: {
                    name: "Rahul Patil",
                    email: studentEmail,
                    passwordHash: studentPasswordHash,
                    role: "STUDENT",
                },
            });

            await prisma.student.create({
                data: {
                    userId: studentUser.id,
                    PRN: studentPRN,
                    departmentId: cseDept.id,
                    graduationYear: 2028,
                    academicPathway: "HSC",
                    CGPA: 8.85,
                    tenthPercentage: 88.5,
                    twelfthPercentage: 86.0,
                    activeBacklogs: 0,
                },
            });

            console.log(`Demo Student account created: ${studentEmail}`);
        } else if (existingStudent) {
            await prisma.user.update({
                where: { id: existingStudent.id },
                data: { passwordHash: studentPasswordHash },
            });

            await prisma.student.updateMany({
                where: { userId: existingStudent.id },
                data: { PRN: studentPRN },
            });

            console.log(
                `Demo Student PRN & password updated to PRN: ${studentPassword}`
            );
        }
    } else {
        console.log(
            "Student roster remains clean. Ingest candidates via TPO Batch Ingestion."
        );
    }

    console.log("Database seeding completed successfully.");
}

main()
    .catch((error) => {
        console.error("Seed failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
