import prisma from '../lib/prisma.js';
import bcryptjs from 'bcryptjs';
import crypto from 'crypto';

// --- Helpers for Randomization ---
const randomInt = (min, max) => crypto.randomInt(min, max + 1);
const randomElement = (arr) => arr[crypto.randomInt(0, arr.length)];
const randomDate = (start, end) => {
    const diff = end.getTime() - start.getTime();
    return new Date(start.getTime() + crypto.randomInt(0, diff + 1));
};

const pastDate = (daysAgo) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d;
};
const futureDate = (daysAhead) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d;
};

// Dummy text arrays to make things look real
const taskTitles = [
    'Implement API Authentication', 'Design Landing Page', 'Setup Database Schema',
    'Write E2E Tests', 'Fix Navigation Bug', 'Optimize Image Loading',
    'Update Privacy Policy', 'Create User Onboarding Flow', 'Integrate Payment Gateway',
    'Configure CI/CD Pipeline', 'Migrate Legacy Data', 'Audit Security Logs',
    'Design Email Templates', 'Build Search Feature', 'Refactor State Management'
];
const projectNames = ['Website Redesign', 'Mobile App V2', 'Internal Dashboard', 'Client Portal'];
const clientNames = ['Acme Corp', 'Globex Corporation', 'Initech', 'Soylent Corp', 'Gimsoi'];
const departments = ['Frontend', 'Backend', 'DevOps', 'QA', 'Business Development', 'Data Analytics'];
const frontendDepartment = departments[0];
const backendDepartment = departments[1];
const devopsDepartment = departments[2];
const qaDepartment = departments[3];
const bdDepartment = departments[4];
const dataDepartment = departments[5];

async function main() {
    console.log('Starting rich seed...');

    // Optionally clear existing data for a clean slate
    await prisma.activityLog.deleteMany({});
    await prisma.comment.deleteMany({});
    await prisma.task.deleteMany({});
    await prisma.sprint.deleteMany({});
    await prisma.phase.deleteMany({});
    await prisma.projectAnalytics.deleteMany({});
    await prisma.projectMember.deleteMany({});
    await prisma.project.deleteMany({});
    await prisma.client.deleteMany({});
    // We don't delete users to avoid breaking logins, we just upsert them

    const passwordHash = await bcryptjs.hash('Password123!', 10);

    // 0. Conditionally create the Demo Account securely via environment variables
    if (process.env.DEMO_PASSWORD) {
        const demoHash = await bcryptjs.hash(process.env.DEMO_PASSWORD, 10);
        await prisma.user.upsert({
            where: { email: 'demo.account@gimsoi.com' },
            update: { password: demoHash, role: 'ADMIN', isVerified: true },
            create: {
                email: 'demo.account@gimsoi.com',
                fullName: 'Demo Account',
                password: demoHash,
                role: 'ADMIN',
                isVerified: true,
            },
        });
        console.log('Demo account securely seeded from environment.');
    }

    // 1. Create Users for each role
    const admin = await prisma.user.upsert({
        where: { email: 'admin@gimsoi.com' },
        update: {},
        create: {
            email: 'admin@gimsoi.com',
            fullName: 'Admin User',
            password: passwordHash,
            role: 'ADMIN',
            isVerified: true,
        },
    });

    const pm = await prisma.user.upsert({
        where: { email: 'pm@gimsoi.com' },
        update: {},
        create: {
            email: 'pm@gimsoi.com',
            fullName: 'Sarah Mitchell', // Project Manager
            password: passwordHash,
            role: 'PM',
            isVerified: true,
        },
    });

    const intern = await prisma.user.upsert({
        where: { email: 'intern@gimsoi.com' },
        update: {},
        create: {
            email: 'intern@gimsoi.com',
            fullName: 'Intern User',
            password: passwordHash,
            role: 'INTERN',
            isVerified: true,
        },
    });

    const clientUser = await prisma.user.upsert({
        where: { email: 'client@gimsoi.com' },
        update: {},
        create: {
            email: 'client@gimsoi.com',
            fullName: 'Client User',
            password: passwordHash,
            role: 'CLIENT',
            isVerified: true,
        },
    });

    // Gimsoi Users - Dummy accounts

    const tirelo = await prisma.user.upsert({
        where: { email: 'tirelo@gimsoi.com' },
        update: {},
        create: {
            email: 'tirelo@gimsoi.com',
            fullName: 'Tirelo Maile',
            password: passwordHash,
            role: 'ADMIN',
            isVerified: true,
        },
    });

       const thabo = await prisma.user.upsert({
        where: { email: 'thabo@gimsoi.com' },
        update: { department: backendDepartment },
        create: {
            email: 'thabo@gimsoi.com',
            fullName: 'Thabo Mootwana',
            password: passwordHash,
            role: 'PM',
            department: backendDepartment,
            isVerified: true,
        },
    });

       const regomoditswe = await prisma.user.upsert({
        where: { email: 'regomoditswe@gimsoi.com' },
        update: { department: bdDepartment},
        create: {
            email: 'regomoditswe@gimsoi.com',
            fullName: 'Regomoditswe Mogorosi',
            password: passwordHash,
            role: 'PM',
            department: bdDepartment,
            isVerified: true,
        },
    });

     const mojalefa = await prisma.user.upsert({
        where: { email: 'mojalefa@gimsoi.com' },
        update: { department: backendDepartment },
        create: {
            email: 'mojalefa@gimsoi.com',
            fullName: 'Mojalefa Matshepe',
            password: passwordHash,
            role: 'INTERN',
            department: backendDepartment,
            isVerified: true,
        },
    });

    const kgalalelo = await prisma.user.upsert({
        where: { email: 'kgalalelo@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'kgalalelo@gimsoi.com',
            fullName: 'Kgalalelo Modise',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const brytom = await prisma.user.upsert({
        where: { email: 'brytom@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'brytom@gimsoi.com',
            fullName: 'Brytom Mello',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment, 
            isVerified: true,
        },
    });

    const boitumelo = await prisma.user.upsert({
        where: { email: 'boitumelo@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'boitumelo@gimsoi.com',
            fullName: 'Boitumelo Molekane',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const sellonyane = await prisma.user.upsert({
        where: { email: 'sellonyane@gimsoi.com' },
        update: { department: backendDepartment },
        create: {
            email: 'sellonyane@gimsoi.com',
            fullName: 'Sellonyane Mokati',
            password: passwordHash,
            role: 'INTERN',
            department: backendDepartment,
            isVerified: true,
        },
    });

    const minenhle = await prisma.user.upsert({
        where: { email: 'minenhle@gimsoi.com' },
        update: { department: devopsDepartment },
        create: {
            email: 'minenhle@gimsoi.com',
            fullName: 'Minenhle Langa',
            password: passwordHash,
            role: 'INTERN',
            department: devopsDepartment,
            isVerified: true,
        },
    });

    const lefuno = await prisma.user.upsert({
        where: { email: 'lefuno@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'lefuno@gimsoi.com',
            fullName: 'Lefuno Sadiki',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const tebogo = await prisma.user.upsert({
        where: { email: 'tebogo@gimsoi.com' },
        update: { department: devopsDepartment },
        create: {
            email: 'tebogo@gimsoi.com',
            fullName: 'Tebobo Letsholonyane',
            password: passwordHash,
            role: 'INTERN',
            department: devopsDepartment,
            isVerified: true,
        },
    });

    const nteboheng = await prisma.user.upsert({
        where: { email: 'nteboheng@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'nteboheng@gimsoi.com',
            fullName: 'Nteboheng Mosikidi',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const phemelo = await prisma.user.upsert({
        where: { email: 'phemelo@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'phemelo@gimsoi.com',
            fullName: 'Phemelo Mafuma',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const sinenhlanhla = await prisma.user.upsert ({
        where: { email: 'sinenhlanhla@gimsoi.com'},
        update: { department: bdDepartment },
        create: {
            email: 'sinenhlanhla@gimsoi.com',
            fullName: 'Sedima Mohale',
            password: passwordHash,
            role: 'INTERN',
            department: bdDepartment,
            isVerified: true,
        },
    });

    const sehulong = await prisma.user.upsert({
        where: { email: 'sehulong@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'sehulong@gimsoi.com',
            fullName: 'Sehulong Koopedi',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const thabang = await prisma.user.upsert({
        where: { email: 'thabang@gimsoi.com' },
        update: { department: backendDepartment },
        create: {
            email: 'thabang@gimsoi.com',
            fullName: 'Thabang Selowa',
            password: passwordHash,
            role: 'INTERN',
            department: backendDepartment,
            isVerified: true,
        },
    });

    const zeke = await prisma.user.upsert({
        where: { email: 'zeke@gimsoi.com' },
        update: { department: frontendDepartment },
        create: {
            email: 'zeke@gimsoi.com',
            fullName: 'Zeke Baloyi',
            password: passwordHash,
            role: 'INTERN',
            department: frontendDepartment,
            isVerified: true,
        },
    });

    const mahmood = await prisma.user.upsert({
        where: { email: 'mahmood@gimsoi.com' },
        update: { department: backendDepartment },
        create: {
            email: 'mahmood@gimsoi.com',
            fullName: 'Mahmood Chalamanda',
            password: passwordHash,
            role: 'INTERN',
            department: backendDepartment,
            isVerified: true,
        },
    });

    const kamogelo = await prisma.user.upsert({
        where: { email: 'kamogelo@gimsoi.com' },
        update: { department: bdDepartment },
        create: {
            email: 'kamogelo@gimsoi.com',
            fullName: 'Kamogelo Molefe',
            password: passwordHash,
            role: 'INTERN',
            department: bdDepartment,
            isVerified: true,

        },
    });

    const naledi = await prisma.user.upsert({
        where: { email: 'naledi@gimsoi.com' },
        update: { department: bdDepartment },
        create: {
            email: 'naledi@gimsoi.com',
            fullName: 'Naledi Mohoje',
            password: passwordHash,
            role: 'INTERN',
            department: bdDepartment,
            isVerified: true,

        },
    });

    const siyabonga = await prisma.user.upsert({
        where: { email: 'siyabonga@gimsoi.com' },
        update: { department: dataDepartment },
        create: {
            email: 'siyabonga@gimsoi.com',
            fullName: 'Siyabonga Saule',
            password: passwordHash,
            role: 'INTERN',
            department: dataDepartment,
            isVerified: true,

        },
    });

    const sanele = await prisma.user.upsert({
        where: { email: 'sanele@gimsoi.com' },
        update: { department: dataDepartment },
        create: {
            email: 'sanele@gimsoi.com',
            fullName: 'Sanele Mthembu',
            password: passwordHash,
            role: 'INTERN',
            department: dataDepartment,
            isVerified: true,

        },
    });

    const lebogang = await prisma.user.upsert({
        where: { email: 'lebogang@gimsoi.com' },
        update: { department: dataDepartment },
        create: {
            email: 'lebogang@gimsoi.com',
            fullName: 'Lebogang Thema',
            password: passwordHash,
            role: 'INTERN',
            department: dataDepartment,
            isVerified: true,

        },
    });

    const thuto = await prisma.user.upsert({
        where: { email: 'thuto@gimsoi.com' },
        update: { department: dataDepartment },
        create: {
            email: 'thuto@gimsoi.com',
            fullName: 'Thuto Mkhatswa',
            password: passwordHash,
            role: 'INTERN',
            department: dataDepartment,
            isVerified: true,

        },
    });

    const teamUsers = [admin, pm, intern ];
    const allUsers = [...teamUsers, clientUser];

    // 2. Create Clients
    const clients = [];
    for (const name of clientNames) {
        const client = await prisma.client.create({
            data: {
                name,
                contactEmail: `contact@${name.toLowerCase().replace(/\s/g, '')}.com`,
                createdByUserId: admin.id,
            },
        });
        clients.push(client);
    }

    // 3. Create Projects
    const projectStatuses = ['ACTIVE', 'ACTIVE', 'DRAFT', 'COMPLETED'];
    const projects = [];

    for (let i = 0; i < projectNames.length; i++) {
        const status = projectStatuses[i];
        const project = await prisma.project.create({
            data: {
                name: projectNames[i],
                status: status,
                clientId: randomElement(clients).id,
                createdByUserId: pm.id,
                description: `This is a sample description for ${projectNames[i]}`,
            },
        });

        // Add Members to Project
        for (const user of allUsers) {
            await prisma.projectMember.create({
                data: {
                    projectId: project.id,
                    userId: user.id,
                    role: user.id === pm.id ? 'OWNER' : 'MEMBER'
                }
            });
        }

        // 4. Create Phases for Project
        const phases = [];
        const phaseNames = ['Discovery & Planning', 'Design', 'Development', 'Testing & QA', 'Deployment'];
        for (let p = 0; p < phaseNames.length; p++) {
            const phaseStatus = p < 2 ? 'COMPLETED' : (p === 2 ? 'ACTIVE' : 'DRAFT');
            const phase = await prisma.phase.create({
                data: {
                    name: phaseNames[p],
                    status: phaseStatus,
                    projectId: project.id,
                    order: p,
                    startDate: pastDate(30 - p * 7),
                    endDate: pastDate(30 - (p + 1) * 7),
                }
            });
            phases.push(phase);
        }

        // 5. Create Sprints for Project
        const sprints = [];
        // Past Sprints
        for (let s = 1; s <= 3; s++) {
            const sprint = await prisma.sprint.create({
                data: {
                    name: `Sprint ${s} - Past`,
                    status: 'CLOSED',
                    projectId: project.id,
                    startDate: pastDate(40 - s * 14),
                    endDate: pastDate(40 - (s + 1) * 14),
                }
            });
            sprints.push(sprint);
        }
        // Active Sprint
        const activeSprint = await prisma.sprint.create({
            data: {
                name: 'Sprint 4 - Current',
                status: 'ACTIVE',
                projectId: project.id,
                startDate: pastDate(7),
                endDate: futureDate(7),
            }
        });
        sprints.push(activeSprint);

        // Future Sprint
        const futureSprint = await prisma.sprint.create({
            data: {
                name: 'Sprint 5 - Next',
                status: 'PLANNING',
                projectId: project.id,
                startDate: futureDate(8),
                endDate: futureDate(22),
            }
        });
        sprints.push(futureSprint);

        // 6. Create Tasks for Project
        // Generate ~40 tasks
        const numTasks = randomInt(30, 50);
        let completedTasksCount = 0;
        let blockedTasksCount = 0;
        let cancelledTasksCount = 0;
        for (let t = 0; t < numTasks; t++) {
            const titleBase = randomElement(taskTitles);
            const title = `${titleBase} - Part ${randomInt(1, 10)}`;
            
            // Randomly select status
            const statusChoices = ['TODO', 'IN_PROGRESS', 'DONE', 'DONE', 'BLOCKED', 'TODO', 'IN_PROGRESS'];
            const taskStatus = randomElement(statusChoices);
            
            // Prioritize older sprints for DONE tasks, active sprint for IN_PROGRESS
            let sprintId = null;
            if (taskStatus === 'DONE') {
                sprintId = randomElement(sprints.slice(0, 3)).id; // Past sprints
            } else if (taskStatus === 'IN_PROGRESS' || taskStatus === 'BLOCKED') {
                sprintId = activeSprint.id; // Current sprint
            } else {
                sprintId = randomElement(sprints.slice(3, 5)).id; // Current or Future
            }

            const priorityChoices = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
            const priority = randomElement(priorityChoices);

            // Mix up due dates: 20% overdue, 80% future/current
            const isOverdue = Math.random() < 0.2 && taskStatus !== 'DONE';
            const dueDate = isOverdue ? pastDate(randomInt(1, 15)) : futureDate(randomInt(1, 30));

            // CompletedAt logic
            const completedAt = taskStatus === 'DONE' ? pastDate(randomInt(1, 20)) : null;

            const task = await prisma.task.create({
                data: {
                    title,
                    description: `Rich dummy content for ${title}. Needs to be robust for testing.`,
                    status: taskStatus,
                    projectId: project.id,
                    sprintId,
                    phaseId: randomElement(phases).id,
                    assigneeId: teamUsers[t % teamUsers.length].id,
                    reporterId: pm.id,
                    priority,
                    dueDate,
                    completedAt,
                    isBlocked: taskStatus === 'BLOCKED',
                }
            });

            // Analytics counters
            if (taskStatus === 'DONE') completedTasksCount++;
            if (taskStatus === 'BLOCKED') blockedTasksCount++;
            if (taskStatus === 'CANCELLED') cancelledTasksCount++;

            // Create Activity Logs
            const actions = ['CREATED', 'ASSIGNED', 'STATUS_CHANGE'];
            for (let i = 0; i < randomInt(1, 3); i++) {
                await prisma.activityLog.create({
                    data: {
                        taskId: task.id,
                        userId: pm.id,
                        action: randomElement(actions),
                        createdAt: pastDate(randomInt(1, 30)),
                    }
                });
            }

            // Create Comments (50% chance)
            if (crypto.randomInt(0, 2) === 1) {
                for (let i = 0; i < randomInt(1, 2); i++) {
                    await prisma.comment.create({
                        data: {
                            content: `This is a sample comment #${i + 1} for task: ${title}.`,
                            taskId: task.id,
                            userId: pm.id,
                            createdAt: pastDate(randomInt(1, 30)),
                        }
                    });
                }
            }
        }

        // 7. Create Project Analytics
        await prisma.projectAnalytics.create({
            data: {
                projectId: project.id,
                totalTasks: numTasks,
                completedTasks: completedTasksCount,
                blockedTasks: blockedTasksCount,
                cancelledTasks: cancelledTasksCount,
                totalSprints: sprints.length,
                activeSprints: sprints.filter(s => s.status === 'ACTIVE').length,
            }
        });

        projects.push(project);
    }

    const aiLayerProject = await prisma.project.create({
        data: {
            name: 'AI Layer',
            status: 'ACTIVE',
            clientId: clients[4].id,
            createdByUserId: tirelo.id,
            description: 'AI Layer project with explicitly assigned sprint tasks.',
            milestones: JSON.stringify([
                'Architecture and requirements approved',
                'Frontend information experience completed',
                'Recommendation engine validated',
                'Demo and rollout plan prepared',
                'Stress testing'
            ]),
            members: {
                create: [
                    { userId: tirelo.id, role: 'OWNER' },
                    { userId: thabo.id, role: 'OWNER' },
                    { userId: regomoditswe.id, role: 'MEMBER' },
                    { userId: zeke.id, role: 'MEMBER' },
                    { userId: sehulong.id, role: 'MEMBER' },
                    { userId: lefuno.id, role: 'MEMBER' },
                    { userId: nteboheng.id, role: 'MEMBER' },
                    { userId: brytom.id, role: 'MEMBER' },
                    { userId: phemelo.id, role: 'MEMBER' },
                    { userId: kgalalelo.id, role: 'MEMBER' },
                    { userId: boitumelo.id, role: 'MEMBER' },
                    { userId: mahmood.id, role:'MEMBER' },
                    { userId: thabang.id, role: 'MEMBER' },
                    { userId: sellonyane.id, role: 'MEMBER' },
                    { userId: mojalefa.id, role: 'MEMBER' },
                    { userId: tebogo.id, role: 'MEMBER' },
                    { userId: minenhle.id, role: 'MEMBER' },
                    { userId: siyabonga.id, role: 'MEMBER' },
                    { userId: sanele.id, role: 'MEMBER' },
                    { userId: sinenhlanhla.id, role: 'MEMBER' },
                    { userId: lebogang.id, role: 'MEMBER' },
                    { userId: naledi.id, role: 'MEMBER' },
                    { userId: thuto.id, role: 'MEMBER' },
                    { userId: kamogelo.id, role: 'MEMBER' },
                ],
            },
        },
    });

    const aiLayerPhases = [];
    const aiLayerPhaseDefinitions = [
        { name: 'Architecture & Requirements', status: 'COMPLETED', startDate: pastDate(56), endDate: pastDate(42) },
        { name: 'Frontend Experience', status: 'ACTIVE', startDate: pastDate(41), endDate: futureDate(7) },
        { name: 'Recommendation Engine', status: 'DRAFT', startDate: futureDate(8), endDate: futureDate(21) },
        { name: 'Pilot & Rollout', status: 'DRAFT', startDate: futureDate(22), endDate: futureDate(35) },
    ];
    for (const [phaseOrder, phaseDefinition] of aiLayerPhaseDefinitions.entries()) {
        const phase = await prisma.phase.create({
            data: {
                ...phaseDefinition,
                description: `AI Layer milestone: ${phaseDefinition.name}`,
                order: phaseOrder,
                projectId: aiLayerProject.id,
            },
        });
        aiLayerPhases.push(phase);
    }

    const aiLayerSprintOne = await prisma.sprint.create({
        data: {
            name: 'Sprint 1',
            goal: 'Define the AI Layer architecture and requirements.',
            status: 'CLOSED',
            projectId: aiLayerProject.id,
            startDate: pastDate(56),
            endDate: pastDate(42),
            createdByUserId: tirelo.id,
        },
    });

    const aiLayerSprintTwo = await prisma.sprint.create({
        data: {
            name: 'Sprint 2',
            goal: 'Define recommendations rules and employee capacity requirements',
            status: 'CLOSED',
            projectId: aiLayerProject.id,
            startDate: pastDate(41),
            endDate: pastDate(28),
            createdByUserId: tirelo.id,
        },
    });

      const aiLayerSprintThree = await prisma.sprint.create({
        data: {
            name: 'Sprint 3',
            goal: 'Validate AI agent user journeys and dashboard requirements',
            status: 'CLOSED',
            projectId: aiLayerProject.id,
            startDate: pastDate(27),
            endDate: pastDate(14),
            createdByUserId: tirelo.id,
        },
    });

    const aiLayerSprintFour = await prisma.sprint.create({
        data: {
            name: 'Sprint 4',
            goal: 'Finalise requirements',
            status: 'ACTIVE',
            projectId: aiLayerProject.id,
            startDate: pastDate(7),
            endDate: futureDate(7),
            createdByUserId: tirelo.id,
        },
    });

    const aiLayerSprintFive = await prisma.sprint.create({
        data: {
            name: 'Sprint 5',
            goal: 'Prepare demo, rollout communication and phase 2 roadmap',
            status: 'PLANNING',
            projectId: aiLayerProject.id,
            startDate: futureDate(8),
            endDate: futureDate(22),
            createdByUserId: tirelo.id,
        },
    });
    const frontendLabel = await prisma.label.create({
        data: {
            name: frontendDepartment,
            color: '#2563EB',
            projectId: aiLayerProject.id,
        },
    });
    const aiLayerTasks = [

        //sprint 1 tasks

        {
            title: 'Login Page - Information icon',
            description: 'Provide users with additional information about the login page',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: zeke.id,
            teamIds: [sehulong.id],
            storyPoints: 2,
            priority: 'LOW',
            status: 'DONE',
        },
        {
            title: 'SignUp page - Information icon',
            description: 'Provide users with additional information about the sign-up page',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: lefuno.id,
            teamIds: [nteboheng.id],
            storyPoints: 3,
            priority: 'LOW',
            status: 'DONE',
        },
        {
            title: 'Aggregate View',
            description: 'A UI component used in dashboard, project management tools and data analytics.',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: brytom.id,
            teamIds: [phemelo.id],
            storyPoints: 10,
            priority: 'MEDIUM',
            status: 'TODO',
        },
        {
            title: 'Information Column',
            description: 'To give users a quick overview of all their projects.',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: kgalalelo.id,
            teamIds: [boitumelo.id],
            storyPoints: 10,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Backend Development API & Services',
            description: 'Implement risk fields, scoring logic and supporting baceknd API',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: mahmood.id,
            teamIds: [thabang.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'DONE',
        },

        {
           title: 'Backend Development API & Services',
            description: 'Implement risk fields, scoring logic and supporting baceknd API',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: thabang.id,
            teamIds: [mahmood.id],
            storyPoints: 3,
            priority: 'HIGH',
            status: 'DONE',
        },
         {
           title: 'Backend Development API & Services',
            description: 'Implement risk fields, scoring logic and supporting baceknd API',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: sellonyane.id,
            teamIds: [thabo.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'DONE',
        },
         {
           title: 'Backend Development API & Services',
            description: 'Implement risk fields, scoring logic and supporting baceknd API',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: thabo.id,
            teamIds: [sellonyane.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Setup the initial CI/CD pipeline using GitHub Actions',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: mojalefa.id,
            teamIds: [tebogo.id],
            storyPoints: 3,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Deploy the first version of the backend',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: tebogo.id,
            teamIds: [mojalefa.id],
            storyPoints: 6,
            priority: 'HIGH',
            status: 'DONE',
        },
         {
           title: 'Deploy Frontend and Verifiy backend health endpoints',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: minenhle.id,
            teamIds: [mojalefa.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'DONE',
        },

         {
           title: 'Project risk indicators',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: sinenhlanhla.id,
            teamIds: [regomoditswe.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Business requirements',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: regomoditswe.id,
            teamIds: [sinenhlanhla.id],
            storyPoints: 3,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Acceptance criteria',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: naledi.id,
            teamIds: [regomoditswe.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'AI Business rules',
            description: '',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: kamogelo.id,
            teamIds: [regomoditswe.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },

        {
           title: 'Data Science & AI Design',
            description: 'define ai agent capabilities',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: siyabonga.id,
            teamIds: [lebogang.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Business Requirements & Process Mapping',
            description:  'Identify stakeholders',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: lebogang.id,
            teamIds: [siyabonga.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Data Model',
            description:  'Cretae the data fields and ownership',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: thuto.id,
            teamIds: [siyabonga.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Tracker Structure',
            description:  'design the project tracker structure',
            sprintId: aiLayerSprintOne.id,
            phaseId: aiLayerPhases[0].id,
            assigneeId: sanele.id,
            teamIds: [siyabonga.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },

        // SPRINT 02

         {
           title: 'Secure the Anthropic API key',
            description:  'Secure AI API integration',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: mojalefa.id,
            teamIds: [tebogo.id],
            storyPoints: 3,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Deploy the updated frontend code',
            description:  'Secure AI API integration',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: tebogo.id,
            teamIds: [minenhle.id],
            storyPoints: 2,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Test and Validate the Gmail SMTP',
            description:  'Secure AI API integration',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: minenhle.id,
            teamIds: [mojalefa.id],
            storyPoints: 2,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Implement recommendation logic',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: thabang.id,
            teamIds: [thabo.id],
            storyPoints: 4,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Expose recommendations results',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: mahmood.id,
            teamIds: [thabo.id],
            storyPoints: 5,
            priority: 'URGENT',
            status: 'DONE',
        },
        {
           title: 'Support API integration',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: thabo.id,
            teamIds: [tirelo.id],
            storyPoints: 5,
            priority: 'URGENT',
            status: 'TODO',
        },
        {
           title: 'Support capacity data and model requirements',
            description:  'Validate endpoint behaviour, permissions and response format',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: mojalefa.id,
            teamIds: [tirelo.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'BLOCKED',
        },
        {
           title: 'Test API behaviour',
            description:  'maintain technical and API documentation',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: sellonyane.id,
            teamIds: [tirelo.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Recommendations Rule',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: kamogelo.id,
            teamIds: [sinenhlanhla.id],
            storyPoints: 6,
            priority: 'LOW',
            status: 'TODO',
        },
        {
           title: 'Recommendations Rule',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: kamogelo.id,
            teamIds: [sinenhlanhla.id],
            storyPoints: 6,
            priority: 'LOW',
            status: 'TODO',
        },
        {
           title: 'Employee capacity and workload requirements',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: sinenhlanhla.id,
            teamIds: [tirelo.id],
            storyPoints: 7,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Business Validation',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: regomoditswe.id,
            teamIds: [sinenhlanhla.id],
            storyPoints: 6,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Recommendation use cases',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: nteboheng.id,
            teamIds: [sinenhlanhla.id],
            storyPoints: 8,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'AI Intelligence & decision engine',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: nteboheng.id,
            teamIds: [siyabonga.id],
            storyPoints: 5,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'AI Governance',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: lebogang.id,
            teamIds: [siyabonga.id],
            storyPoints: 5,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Business Rules',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: thuto.id,
            teamIds: [siyabonga.id],
            storyPoints: 5,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'KPI intelligence framework',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: sanele.id,
            teamIds: [siyabonga.id],
            storyPoints: 5,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'KPI calculations',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: siyabonga.id,
            teamIds: [lebogang.id],
            storyPoints: 10,
            priority: 'URGENT',
            status: 'DONE',
        },
        {
           title: 'card design and visual labels',
            description:  'implement colour-coded priority labels',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: zeke.id,
            teamIds: [tirelo.id],
            storyPoints: 4,
            priority: 'URGENT',
            status: 'DONE',
        },
        {
           title: 'Card details and Action buttons',
            description:  'build the pop-up',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: phemelo.id,
            teamIds: [tirelo.id],
            storyPoints: 4,
            priority: 'URGENT',
            status: 'DONE',
        },
        {
           title: 'AI Recommendations page',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: brytom.id,
            teamIds: [tirelo.id],
            storyPoints: 4,
            priority: 'URGENT',
            status: 'DONE',
        },
        {
           title: '+Add task button',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: kgalalelo.id,
            teamIds: [tirelo.id],
            storyPoints: 2,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Task Status',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: nteboheng.id,
            teamIds: [tirelo.id],
            storyPoints: 2,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Sprint 2 Documentation',
            description:  '',
            sprintId: aiLayerSprintTwo.id,
            phaseId: aiLayerPhases[1].id,
            assigneeId: nteboheng.id,
            teamIds: [tirelo.id],
            storyPoints: 1,
            priority: 'LOW',
            status: 'DONE',
        },
        // SPRINT 3
        {
           title: 'Health Metrics and Github PR workflow',
            description:  '',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: boitumelo.id,
            teamIds: [tirelo.id],
            storyPoints: 2,
            priority: 'LOW',
            status: 'DONE',
        },
        {
           title: 'Project Health Panel',
            description:  'build the project health panel',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: sehulong.id,
            teamIds: [tirelo.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Focus today card',
            description:  'build the focus today card component on the task page',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: brytom.id,
            teamIds: [tirelo.id],
            storyPoints: 4,
            priority: 'MEDIUM',
            status: 'DONE',
        },
        {
           title: 'Notification Drawer',
            description:  'Design and implement a notification drawer',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: kgalalelo.id,
            teamIds: [tirelo.id],
            storyPoints: 8,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'Task List card Improvement',
            description:  'Update the task list card to show employees their daily tasks',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: nteboheng.id,
            teamIds: [tirelo.id],
            storyPoints: 5,
            priority: 'HIGH',
            status: 'DONE',
        },
        {
           title: 'AI project insight & Recommendations',
            description:  'Develop AI insights and AI recommendations page',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: zeke.id,
            teamIds: [tirelo.id],
            storyPoints: 10,
            priority: 'URGENT',
            status: 'DONE',
        },
        {
           title: 'Sprint 3 documentation',
            description:  '',
            sprintId: aiLayerSprintThree.id,
            phaseId: aiLayerPhases[2].id,
            assigneeId: lefuno.id,
            teamIds: [tirelo.id],
            storyPoints: 1,
            priority: 'LOW',
            status: 'DONE',
        },
    ];

    for (const task of aiLayerTasks) {
        await prisma.task.create({
            data: {
                status: 'TODO',
                priority: 'MEDIUM',
                ...task,
                completedAt: task.status === 'DONE' ? new Date() : null,
                projectId: aiLayerProject.id,
                reporterId: tirelo.id,
                labels: { connect: [{ id: frontendLabel.id }] },
            },
        });
    }

    await prisma.projectAnalytics.create({
        data: {
            projectId: aiLayerProject.id,
            totalTasks: aiLayerTasks.length,
            completedTasks: aiLayerTasks.filter((task) => task.status === 'DONE').length,
            blockedTasks: 0,
            cancelledTasks: 0,
            totalSprints: 5,
            activeSprints: 1,
        },
    });

    console.log(`Seed completed successfully! Generated ${projects.length + 1} projects, including AI Layer with 5 sprints and ${aiLayerTasks.length} explicitly assigned tasks.`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
