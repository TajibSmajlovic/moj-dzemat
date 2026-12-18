import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { it, expect } from "vitest";

it("upgrades existing subscriptions and post decisions without losing leased deliveries", () => {
  const db = new DatabaseSync(":memory:");

  try {
    const target = "20261217090000_notification_preferences";
    const migrate = (name: string) =>
      db.exec(readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"));

    // Recreate the last deployed schema using only its historical migrations.
    migrate("20260417204405_init");
    migrate("20260426120000_add_post_status");
    migrate("20260503101602_add_question");
    migrate("20260516120000_add_password_updated_at");
    migrate("20260530202213_add_important_date");
    migrate("20260605150221_add_post_video");
    migrate("20260717120000_remove_redundant_user_email_index");
    migrate("20260721190000_add_community_info");
    migrate("20260802183000_add_yearly_important_dates");
    migrate("20260809120000_add_web_push");
    db.exec(`PRAGMA foreign_keys=ON;
 INSERT INTO ImportantDate(id,title,date,updatedAt) VALUES ('date','Title',0,0);
 INSERT INTO Post(id,slug,title,body,type,updatedAt,status,notifyOnPublish) VALUES
 ('off','off','Off','','news',0,'draft',0),('on','on','On','','news',0,'draft',1);
 INSERT INTO PushSubscription(endpointHash, encryptedSubscription,updatedAt) VALUES ('hash','encrypted',0);
 INSERT INTO PostNotification(id,postId,status,skipReason,titleSnapshot,resolverPathSnapshot,deadlineAt,updatedAt) VALUES
 ('a','p','skipped','before_web_push','Old','/objave/otvori/p',0,0),
 ('b','q','pending',NULL,'New','/objave/otvori/q',2000000000000,0);
 INSERT INTO PushDelivery(notificationId,subscriptionId,endpointHashSnapshot,status,attemptCount,leaseOwner,leaseExpiresAt,updatedAt)
 VALUES('b',1,'hash','sending',2,'owner',1900000000000,0);`);
    const before = db.prepare("SELECT * FROM PushDelivery").all();

    migrate(target);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(db.prepare("SELECT * FROM PushDelivery").all()).toEqual(before);
    expect(
      db
        .prepare(
          "SELECT id,decisionKey,category,status,skipReason,deadlineAt FROM PushNotification ORDER BY id",
        )
        .all(),
    ).toEqual([
      {
        id: "a",
        decisionKey: "posts:p",
        category: "posts",
        status: "skipped",
        skipReason: "before_web_push",
        deadlineAt: 0,
      },
      {
        id: "b",
        decisionKey: "posts:q",
        category: "posts",
        status: "pending",
        skipReason: null,
        deadlineAt: 2_000_000_000_000,
      },
    ]);
    expect(
      db
        .prepare("SELECT posts,dates,announcements,encryptedSubscription FROM PushSubscription")
        .get(),
    ).toEqual({ posts: 1, dates: 0, announcements: 0, encryptedSubscription: "encrypted" });
    expect(db.prepare("SELECT reminder,nextReminderAt FROM ImportantDate").get()).toEqual({
      reminder: "none",
      nextReminderAt: null,
    });
    expect(db.prepare("SELECT notifyOnPublish FROM Post ORDER BY id").all()).toEqual([
      { notifyOnPublish: 0 },
      { notifyOnPublish: 1 },
    ]);
  } finally {
    db.close();
  }
});
