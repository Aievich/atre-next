param([string]$Output = 'public/geo/countries-display.json')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore
$world = Get-Content -Raw -Encoding UTF8 'public/geo/countries.json' | ConvertFrom-Json -AsHashtable
$extra = Get-Content -Raw -Encoding UTF8 'public/geo/showcase-ukr-adm1.geojson' | ConvertFrom-Json -AsHashtable
$selected = @('Kherson Oblast','Luhansk Oblast','Donetsk Oblast','Zaporizhia Oblast','Autonomous Republic of Crimea','Sevastopol')
function ToGeometry($geometry) {
  $stream = [System.Windows.Media.StreamGeometry]::new()
  $stream.FillRule = [System.Windows.Media.FillRule]::EvenOdd
  $ctx = $stream.Open()
  $polygons = [System.Collections.Generic.List[object]]::new()
  if ($geometry.type -eq 'Polygon') { $polygons.Add($geometry.coordinates) } else { foreach ($polygon in $geometry.coordinates) { $polygons.Add($polygon) } }
  foreach ($polygon in $polygons) { foreach ($ring in $polygon) {
    if ($ring.Count -lt 4) { continue }
    $ctx.BeginFigure([System.Windows.Point]::new([double]$ring[0][0],[double]$ring[0][1]),$true,$true)
    $points = [System.Windows.Media.PointCollection]::new()
    for ($i=1; $i -lt $ring.Count; $i++) { $points.Add([System.Windows.Point]::new([double]$ring[$i][0],[double]$ring[$i][1])) }
    $ctx.PolyLineTo($points,$true,$false)
  }}
  $ctx.Close(); $stream.Freeze(); return $stream
}
function Combine($a,$b,$mode) {
  return [System.Windows.Media.Geometry]::Combine($a,$b,[System.Windows.Media.GeometryCombineMode]::$mode,$null,0.0000001,[System.Windows.Media.ToleranceType]::Absolute)
}
function ToGeoJson($geometry) {
  $rings = [System.Collections.Generic.List[object]]::new()
  foreach ($figure in $geometry.GetFlattenedPathGeometry(0.0000001,[System.Windows.Media.ToleranceType]::Absolute).Figures) {
    $points = [System.Collections.Generic.List[object]]::new()
    $points.Add(@($figure.StartPoint.X,$figure.StartPoint.Y))
    foreach ($segment in $figure.Segments) {
      if ($segment -is [System.Windows.Media.PolyLineSegment]) { foreach ($point in $segment.Points) { $points.Add(@($point.X,$point.Y)) } }
      elseif ($segment -is [System.Windows.Media.LineSegment]) { $points.Add(@($segment.Point.X,$segment.Point.Y)) }
    }
    if ($points.Count -lt 3) { continue }
    if ($points[0][0] -ne $points[-1][0] -or $points[0][1] -ne $points[-1][1]) { $points.Add(@($points[0][0],$points[0][1])) }
    $area=0.0; for($i=1;$i -lt $points.Count;$i++){ $area += $points[$i-1][0]*$points[$i][1]-$points[$i][0]*$points[$i-1][1] }
    if ([Math]::Abs($area) -lt 1e-12) { continue }
    $rings.Add(@{points=$points; area=$area})
  }
  # WPF emits positive exterior rings; D3 expects the opposite winding.
  $polygons=[System.Collections.Generic.List[object]]::new()
  foreach($ring in $rings | Where-Object { $_.area -gt 0 }) {
    $array=$ring.points.ToArray(); [Array]::Reverse($array)
    $poly=[System.Collections.Generic.List[object]]::new(); $poly.Add($array); $polygons.Add($poly)
  }
  foreach($hole in $rings | Where-Object { $_.area -lt 0 }) {
    $point=[System.Windows.Point]::new($hole.points[0][0],$hole.points[0][1]); $best=$null; $bestArea=[double]::PositiveInfinity
    foreach($polygon in $polygons) {
      $outerRings=[System.Collections.Generic.List[object]]::new(); $outerRings.Add($polygon[0]); $outer=@{type='Polygon';coordinates=$outerRings.ToArray()}; $g=ToGeometry $outer
      if($g.FillContains($point) -and $g.GetArea() -lt $bestArea){$best=$polygon;$bestArea=$g.GetArea()}
    }
    if($null -eq $best){ throw "Could not associate a hole with its exterior ring: area $($hole.area), point $($point.X),$($point.Y), outer count $($polygons.Count)" }
    $array=$hole.points.ToArray(); [Array]::Reverse($array); $best.Add($array)
  }
  $coordinates=[System.Collections.Generic.List[object]]::new(); foreach($polygon in $polygons){$coordinates.Add($polygon.ToArray())}
  return @{type='MultiPolygon';coordinates=$coordinates.ToArray()}
}
$ru=$world.features | Where-Object {$_.properties.code -eq 'RUS'} | Select-Object -First 1
$ua=$world.features | Where-Object {$_.properties.code -eq 'UKR'} | Select-Object -First 1
$rgeo=ToGeometry $ru.geometry; $ugeo=ToGeometry $ua.geometry
Write-Output "Original planar areas: Russia $($rgeo.GetArea()), Ukraine $($ugeo.GetArea())"
foreach($feature in $extra.features | Where-Object {$_.properties.shapeName -in $selected}) {
  $part=ToGeometry $feature.geometry
  $rgeo=Combine $rgeo $part 'Union'
  $ugeo=Combine $ugeo $part 'Exclude'
}
$ugeo=Combine $ugeo $rgeo 'Exclude'
$intersection=Combine $rgeo $ugeo 'Intersect'
Write-Output "Computed planar areas: Russia $($rgeo.GetArea()), Ukraine $($ugeo.GetArea())"
if($intersection.GetArea() -gt 0.000001){throw "Overlapping area remains: $($intersection.GetArea())"}
$ru.geometry=ToGeoJson $rgeo; $ua.geometry=ToGeoJson $ugeo
$roundTrip=Combine (ToGeometry $ru.geometry) (ToGeometry $ua.geometry) 'Intersect'
if($roundTrip.GetArea() -gt 0.000001){throw "Exported contours overlap: $($roundTrip.GetArea())"}
$world | ConvertTo-Json -Depth 100 -Compress | Set-Content -Encoding utf8 -NoNewline $Output
Write-Output "Saved $Output; intersection area $($intersection.GetArea()); exported intersection $($roundTrip.GetArea())"
