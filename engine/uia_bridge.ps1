Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$stdin = [Console]::In
function Reply($id,$result,$error=$null) { $o = [ordered]@{id=$id;result=$result}; if($error){$o.error=$error}; $o | ConvertTo-Json -Compress; [Console]::Out.Flush() }
function Observe($id) {
  try {
    $root=[Windows.Automation.AutomationElement]::RootElement
    $cond=[Windows.Automation.Condition]::TrueCondition
    $nodes=$root.FindAll([Windows.Automation.TreeScope]::Descendants,$cond)
    $items=@(); $n=0
    foreach($el in $nodes){ if($n -ge 120){break}; $name=$el.Current.Name; $type=$el.Current.ControlType.ProgrammaticName; if($name -and $type -match 'Button|Edit|Hyperlink|MenuItem|Tab|CheckBox|ComboBox'){ $r=$el.Current.BoundingRectangle; if($r.Width -gt 0 -and $r.Height -gt 0){$n++;$items += [ordered]@{id=$n;label=$name;type=$type;rect=@{x=[int]$r.X;y=[int]$r.Y;width=[int]$r.Width;height=[int]$r.Height}}} } }
    Reply $id @{elements=$items;screen=@{width=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Width;height=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Height}}
  } catch { Reply $id $null $_.Exception.Message }
}
while($line=$stdin.ReadLine()){ try{$req=$line|ConvertFrom-Json; switch($req.command){'observe'{Observe $req.id}; default{Reply $req.id @{ok=$true;command=$req.command}}} }catch{Reply 0 $null $_.Exception.Message} }
