# Keep finished files in a bucket

**When:** the server has no disk that lasts, or several servers run together.

1. Make a bucket for Nabu, or give it a prefix in one: `?prefix=nabu/`, with the slash at the end.
2. Let Nabu read, write, list and delete in it.
3. Set `NABU_FILES`, and start the server. It writes and deletes a small file, and stops if it can't.

| Where | `NABU_FILES` | Keys |
|---|---|---|
| A folder | `/srv/nabu/files` | |
| Amazon S3 | `s3://my-bucket?region=eu-west-1` | `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, or the role of the machine |
| Anything like S3 | `s3://my-bucket?region=auto&endpoint=https://s3.example.com&use_path_style=true` | The same two |
| Google Cloud Storage | `gs://my-bucket` | `GOOGLE_APPLICATION_CREDENTIALS`, a file, or the account of the machine |
| Azure Blob Storage | `azblob://my-container` | `AZURE_STORAGE_ACCOUNT`, and `AZURE_STORAGE_KEY` or the identity of the machine |

Never put a key in `NABU_FILES`.

In the chart that is `files.url`. The keys go in `extraEnv`, from a secret, or the cloud gives them to `serviceAccountName`. With a database and a bucket, `replicas` can be more than one.

Nabu removes its files after an hour. If servers stop for good, theirs stay, so a rule of the bucket that removes what is older than a day is a good idea.

## Try a change without a cloud

These act like the three clouds, on this computer. The tests run on whatever is in `NABU_TEST_FILES`, with spaces between.

```bash
docker run -d --rm --name nabu-try-s3 -p 127.0.0.1:7070:7070 -e ROOT_ACCESS_KEY=nabutry -e ROOT_SECRET_KEY=nabutrysecret versity/versitygw --port :7070 posix /tmp
docker run -d --rm --name nabu-try-gs -p 127.0.0.1:4443:4443 fsouza/fake-gcs-server -scheme http -public-host 127.0.0.1:4443
docker run -d --rm --name nabu-try-az -p 127.0.0.1:10000:10000 mcr.microsoft.com/azure-storage/azurite azurite-blob --blobHost 0.0.0.0 --skipApiVersionCheck
```

Then make a bucket in each, and test:

```bash
docker exec nabu-try-s3 mkdir -p /tmp/nabu
curl -s -X POST 'http://127.0.0.1:4443/storage/v1/b?project=nabu' -H 'Content-Type: application/json' -d '{"name":"nabu"}' -o /dev/null -w 'gs %{http_code}\n'
# Azurite has one account for everybody, and its key is in its documentation.
export AZURE_STORAGE_ACCOUNT=devstoreaccount1 AZURE_STORAGE_KEY='Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw=='
now=$(LC_ALL=C date -u '+%a, %d %b %Y %H:%M:%S GMT')
sign=$(printf 'PUT\n\n\n\n\n\n\n\n\n\n\n\nx-ms-date:%s\nx-ms-version:2021-08-06\n/devstoreaccount1/devstoreaccount1/nabu\nrestype:container' "$now" | openssl dgst -sha256 -mac HMAC -macopt hexkey:$(printf %s "$AZURE_STORAGE_KEY" | base64 -d | xxd -p -c 256) -binary | base64)
curl -s -X PUT 'http://127.0.0.1:10000/devstoreaccount1/nabu?restype=container' -H "x-ms-date: $now" -H 'x-ms-version: 2021-08-06' -H "Authorization: SharedKey devstoreaccount1:$sign" -H 'Content-Length: 0' -w 'azblob %{http_code}\n'
export AWS_ACCESS_KEY_ID=nabutry AWS_SECRET_ACCESS_KEY=nabutrysecret STORAGE_EMULATOR_HOST=127.0.0.1:4443
export NABU_TEST_FILES='s3://nabu?region=us-east-1&endpoint=http://127.0.0.1:7070&use_path_style=true&prefix=files/ gs://nabu?prefix=files/ azblob://nabu?protocol=http&domain=127.0.0.1:10000&localemu=true&prefix=files/'
go test -count=1 ./internal/exports
docker stop nabu-try-s3 nabu-try-gs nabu-try-az
```
