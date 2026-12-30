param([string]$file)
$ErrorActionPreference="Stop"
[xml]$s=tar -xOf $file xl/worksheets/sheet1.xml
[xml]$t=tar -xOf $file xl/sharedStrings.xml
$rows=$s.worksheet.sheetData.row
if ($rows[2].c[-1].v -ne '2024'){throw 'Check updated year columns'}
$items=foreach($row in ($rows | Select-Object -Skip 3)){
 if($row.c[0].v -and $row.c[-1].v -and $row.c[-1].r -match '^BE'){
  [PSCustomObject]@{code=[int]$row.c[0].v;name=$t.sst.si[[int]$row.c[1].v].t;year=2024;usd=[double]$row.c[-1].v}
 }
}
$items | ConvertTo-Json | Set-Content -Encoding utf8 data/raw/unpc.json
