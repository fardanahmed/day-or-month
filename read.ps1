# Reads lists of dates (JSON on stdin) with DateTime.Parse of .NET, for two cultures.
$columns = [Console]::In.ReadToEnd() | ConvertFrom-Json -NoEnumerate -DateKind String
$out = foreach ($column in $columns) {
  $found = [ordered]@{}
  foreach ($culture in 'en-US', 'en-GB') {
    $found[".NET DateTime.Parse, $culture"] = @(foreach ($text in $column) {
      $day = [datetime]::MinValue
      if ([datetime]::TryParse($text, [cultureinfo]::GetCultureInfo($culture), 'None', [ref]$day)) { $day.ToString('yyyy-MM-dd') } else { $null }
    })
  }
  $found
}
ConvertTo-Json @($out) -Depth 5 -Compress
