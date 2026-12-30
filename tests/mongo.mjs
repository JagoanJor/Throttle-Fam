import { MongoMemoryReplSet } from "mongodb-memory-server-core";
let m = await MongoMemoryReplSet.create({
  binary: { version: "7.0.14" },
  replSet: {
    count: 1,
    args: [
      "--nounixsocket",
      "--setParameter",
      "diagnosticDataCollectionEnabled=false",
    ],
  },
});
console.log(m.getUri());
