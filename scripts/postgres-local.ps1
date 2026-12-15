param(
  [Parameter(Position = 0)]
  [ValidateSet('start', 'stop')]
  [string]$Action = 'start'
)

$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA 'SweetyPostgres'
$bin = Join-Path $base 'runtime\pgsql\bin'
$data = Join-Path $base 'data'
$pgCtl = Join-Path $bin 'pg_ctl.exe'

if (-not (Test-Path $pgCtl) -or -not (Test-Path (Join-Path $data 'PG_VERSION'))) {
  throw 'The local PostgreSQL runtime is not installed on this computer. Install PostgreSQL or use Docker Compose.'
}

if ($Action -eq 'start') {
  & $pgCtl status -D $data *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Output 'Local PostgreSQL is already running.'
    exit 0
  }

  & $pgCtl -D $data -l (Join-Path $base 'postgres.log') -o '-h 127.0.0.1 -p 5432' -w start
  if ($LASTEXITCODE -ne 0) { throw 'Could not start PostgreSQL. Check the local PostgreSQL log.' }

  $env:PGPASSWORD = 'postgres'
  $psql = Join-Path $bin 'psql.exe'
  $databaseExists = & $psql -h 127.0.0.1 -p 5432 -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'sweety'"
  if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL started, but the database check failed.' }
  if ($databaseExists.Trim() -ne '1') {
    & (Join-Path $bin 'createdb.exe') -h 127.0.0.1 -p 5432 -U postgres sweety
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL started, but could not create the sweety database.' }
  }
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Write-Output 'PostgreSQL is ready at 127.0.0.1:5432 (database: sweety).'
} else {
  & $pgCtl -D $data -m fast -w stop
  if ($LASTEXITCODE -ne 0) { throw 'Could not stop PostgreSQL. Check the local PostgreSQL log.' }
}
