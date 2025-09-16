import knex from "knex";
import { departments } from "../mocks/departments-mocks";
import { positions } from "../mocks/positions-mocks";
import { employees } from "../mocks/employees-mocks";
import { users } from "../mocks/users-mocks";
import { requests } from "../mocks/requests-mocks";
import { tasks } from "../mocks/tasks-mocks";
import { assignments } from "../mocks/assignments-mocks";

// Функция для генерации документов на основе заявок

export async function seed(knex: knex.Knex): Promise<void> {
  console.log("Clearing all tables...");

  await knex("documents").del();
  await knex("comments").del();
  await knex("tasks_assignees_employees").del();
  await knex("requests").del();
  await knex("tasks").del();
  await knex("employees").del();
  await knex("positions").del();
  await knex("departments").del();
  await knex("refresh_tokens").del();
  await knex("users").del();

  console.log("Generating departments and positions...");
  await knex("departments").insert(departments);
  await knex("positions").insert(positions);

  console.log("Generating users and employees...");
  await knex("users").insert(users);
  await knex("employees").insert(employees);

  console.log("Updating employee assigned managers...");
  for (const assignment of assignments) {
    if (assignment.assignedManagerId) {
      await knex("employees")
        .where("id", assignment.employeeId)
        .update({ assignedManagerId: assignment.assignedManagerId });
    }
  }

  console.log("Generating requests and tasks...");
  await knex("requests").insert(requests).returning(['id']);

  // Вставляем задачи без поля assigneeIds (оно используется только для генерации связей)
  const tasksForInsert = tasks.map(task => {
    const { assigneeIds, ...taskWithoutAssigneeIds } = task;
    return taskWithoutAssigneeIds;
  });
  const insertedTasks = await knex("tasks").insert(tasksForInsert).returning(['id']);

  console.log("Generating task assignments...");
  // Генерируем назначения задач (many-to-many)
  const taskAssignments = [];
  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    const insertedTask = insertedTasks[i];

    if (task.assigneeIds && task.assigneeIds.length > 0) {
      for (const assigneeId of task.assigneeIds) {
        taskAssignments.push({
          tasksId: insertedTask.id,
          employeesId: assigneeId
        });
      }
    }
  }
  if (taskAssignments.length > 0) {
    await knex("tasks_assignees_employees").insert(taskAssignments);
  }

  console.log("Database seeding completed successfully!");
}
