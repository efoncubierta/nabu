# 0017: Finished files can be in a bucket, and saved work stays in the database

**Accepted**, 26 December 2026. It changes one line of [0009](0009-keeping.md): exports were always in the data folder, and only one server could run.

**Why.** A server in a cloud often has no disk that lasts or that two servers can share. Videos are large, and are what fills a disk.

**Decision.**

- **`NABU_FILES` says where finished files go**: a folder, `s3://`, `gs://` or `azblob://`. Without it, the folder `exports` in the data folder, as before. What speaks the language of S3 works too, with its address in `endpoint`.
- **Projects and kits stay in the database.** It gives two agents that save at once a clear answer, and lists and old versions for nothing. In a bucket we would have to build all of that.
- **Files are made on the server's own disk**, because `ffmpeg` needs one, and are copied when they are finished.
- **What an export is, is written beside its files.** So any server can say how it is going, give its files and stop it, whichever one makes it. The one that makes it says that it is still there every five seconds. If it is silent for two minutes, the export has failed.
- **Files still come through Nabu**, with its token and the walls between workspaces. Nabu gives no address of the bucket to anybody.
- **Old files are removed by Nabu**, from any server, and only if their record says that they are an export. A bucket can have other things in it.
- **The server tries to write when it starts**, and stops if it can't. A wrong key should not be found at the end of a long video.
- **The keys are the cloud's own**: its variables, or the identity that it gives to the machine. Nabu has no settings for them, and never writes them in a log.

**Weighed.** *Writing our own client for S3*: small, but it would have no identities of the cloud, nor the other two. *Go CDK*, which we took: one library for all of them, with an Apache licence. It makes `nabu-server` twice as large, about 75 MB, which is little beside Chrome. `nabu` doesn't have it. *Links that go straight to the bucket*: less work for the server, but whoever has one needs no token. They can be added if traffic asks for it. *Storage as an extension*: their code runs in a closed page without a network, and has to.

**What follows.**

- Several servers can run together with PostgreSQL and a bucket. Each still makes one export at a time.
- Every question about an export reads from the bucket, so it is a little slower than from a disk.
- `NABU_TEST_FILES` runs the same tests on real buckets, or on programs that act like them.
