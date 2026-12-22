import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it } from "vitest";

const TARGET = "20261222190000_add_notification_choices_and_reminders";

let db: DatabaseSync;

function migrate(name: string) {
  db.exec(readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"));
}

beforeEach(() => {
  db = new DatabaseSync(":memory:");

  const earlier = readdirSync("prisma/migrations").filter(
    (name) => /^\d/.test(name) && name < TARGET,
  );

  for (const name of earlier.sort((left, right) => left.localeCompare(right))) migrate(name);
});

afterEach(() => db.close());

it("keeps what subscribers receive, every past decision and the deliveries in progress", () => {
  db.exec(`PRAGMA foreign_keys=ON;
 INSERT INTO ImportantDate(id,title,date,updatedAt) VALUES ('date','Title',0,0);
 INSERT INTO Post(id,slug,title,body,type,updatedAt,status) VALUES
 ('p1','p1','Rahmetli','','smrtovnica',0,'published'),('p2','p2','Akcija','','obavijest',0,'published');
 INSERT INTO PostEvent(id,day,postId,updatedAt) VALUES ('e1',0,'p2',0);
 INSERT INTO PushSubscription(endpointHash,encryptedSubscription,updatedAt) VALUES ('hash','encrypted',0);
 INSERT INTO PostNotification(id,postId,status,skipReason,titleSnapshot,resolverPathSnapshot,deadlineAt,updatedAt) VALUES
 ('n1','p1','skipped','before_web_push','Rahmetli','/objave/otvori/p1',0,0),
 ('n2','p2','pending',NULL,'Akcija','/objave/otvori/p2',2000000000000,0),
 ('n3','gone','completed',NULL,'Obrisana','/objave/otvori/gone',0,0);
 INSERT INTO PushDelivery(notificationId,subscriptionId,endpointHashSnapshot,status,attemptCount,leaseOwner,leaseExpiresAt,updatedAt)
 VALUES('n2',1,'hash','sending',2,'owner',1900000000000,0);`);
  const deliveries = db.prepare("SELECT * FROM PushDelivery").all();

  migrate(TARGET);

  expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.prepare("SELECT * FROM PushDelivery").all()).toEqual(deliveries);
  expect(
    db
      .prepare(
        "SELECT obituaries,news,reminders,announcements,encryptedSubscription FROM PushSubscription",
      )
      .all(),
  ).toEqual([
    { obituaries: 1, news: 1, reminders: 0, announcements: 0, encryptedSubscription: "encrypted" },
  ]);
  expect(
    db
      .prepare(
        "SELECT id,decisionKey,category,source,sourceId,status,skipReason,deadlineAt FROM PushNotification ORDER BY id",
      )
      .all(),
  ).toEqual([
    {
      id: "n1",
      decisionKey: "posts:p1",
      category: "obituaries",
      source: "post",
      sourceId: "p1",
      status: "skipped",
      skipReason: "before_web_push",
      deadlineAt: 0,
    },
    {
      id: "n2",
      decisionKey: "posts:p2",
      category: "news",
      source: "post",
      sourceId: "p2",
      status: "pending",
      skipReason: null,
      deadlineAt: 2_000_000_000_000,
    },
    {
      id: "n3",
      decisionKey: "posts:gone",
      category: "news",
      source: "post",
      sourceId: "gone",
      status: "completed",
      skipReason: null,
      deadlineAt: 0,
    },
  ]);

  for (const table of ["ImportantDate", "PostEvent"]) {
    expect(db.prepare(`SELECT reminder,nextReminderAt FROM ${table}`).all()).toEqual([
      { reminder: "none", nextReminderAt: null },
    ]);
  }
});
