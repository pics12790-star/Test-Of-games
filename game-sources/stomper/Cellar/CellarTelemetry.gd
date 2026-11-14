extends Node

const LEVELS = [1,2,3,4,5,6,7,8,9,10,18]
var pause_panel
var sound_button
var menu_button
var serial = 0
var started = false
var terminal = false
var external_paused = false
var current = 0
var data = {}
var stages = []
var events = []
var counters = {}
var last_position = Vector2.ZERO
var has_position = false
var jump_held_ms = -1.0
var power_origin = null
var clock = 0.0
var publish_time = 0.0

func _ready():
	pause_mode = Node.PAUSE_MODE_PROCESS
	_make_pause_menu()

func begin():
	serial += 1
	started = true
	terminal = false
	clock = 0
	stages = []
	events = []
	counters = {"deaths":0,"freeRetries":0,"jumps":0,"doubleJumps":0,"tapJumps":0,"heldJumps":0,"landings":0,"dashes":0,"stomps":0,"reusableStomps":0,"springStomps":0,"powerAcquisitions":0,"movingMs":0.0,"stationaryMs":0.0,"distance":0.0}
	for map in LEVELS:
		stages.append({"map":map,"index":LEVELS.find(map)+1,"state":"not_reached","attempts":0,"activeMs":0.0,"deaths":0,"freeRetries":0,"completed":false,"obstacles":[]})
	data = {"nativeId":str(OS.get_ticks_msec())+"-"+str(serial),"activeMs":0.0,"eventsTruncated":false,"status":"playing","lives":9}
	log_event("campaign-start")

func row():
	var index = LEVELS.find(current)
	return stages[index] if index >= 0 and stages.size() == 11 else null

func enter_stage(map,scene):
	if not started:
		begin()
	elif jump_held_ms >= 0:
		release_jump("stage-change")
	current = map
	has_position = false
	jump_held_ms = -1
	power_origin = null
	var stage = row()
	if stage == null:
		return
	stage.attempts += 1
	if not stage.completed:
		stage.state = "playing"
	stage.obstacles = []
	_inventory(scene,stage.obstacles)
	log_event("stage-enter",{"attempt":stage.attempts,"obstacles":stage.obstacles})
	publish()

func _inventory(node,list):
	if node is Enemy:
		list.append({"id":str(node.get_path()),"type":enemy_kind(node),"reusable":node is EnemyInvulnerable,"power":int(node.powerup)})
	elif node is Saw or node.name.begins_with("Spikes"):
		list.append({"id":str(node.get_path()),"type":"saw" if node is Saw else "spikes"})
	for child in node.get_children():
		_inventory(child,list)

func enemy_kind(enemy):
	if enemy.powerup == Enemy.Powerup.DOUBLE_JUMP:
		return "moth"
	if enemy.powerup == Enemy.Powerup.DASH:
		return "dragonfly"
	if enemy is EnemyBigBounce:
		return "spring-flea"
	return "helmet-bee" if enemy is EnemyInvulnerable else "bat"

func log_event(type,extra = {}):
	if not started or terminal:
		return
	if events.size() < 700:
		var entry = {"type":type,"activeMs":clock,"map":current,"stageAttempt":row().attempts if row() != null else 0}
		for key in extra:
			entry[key] = extra[key]
		events.append(entry)
	else:
		data.eventsTruncated = true

func jump(is_double):
	if not started or terminal:
		return
	counters.jumps += 1
	if is_double:
		counters.doubleJumps += 1
		_power_use("double-jump")
	jump_held_ms = 0
	log_event("jump",{"double":is_double})

func release_jump(reason = "released"):
	if jump_held_ms < 0:
		return
	var short = jump_held_ms < 150
	counters["tapJumps" if short else "heldJumps"] += 1
	log_event("jump-release",{"heldMs":jump_held_ms,"classification":"tap" if short else "held","reason":reason})
	jump_held_ms = -1

func landed():
	if started and not terminal and is_instance_valid(CellarSkin.player) and CellarSkin.player.is_on_floor():
		counters.landings += 1
		log_event("landing")

func dash():
	if started and not terminal:
		counters.dashes += 1
		_power_use("dash")
		log_event("dash")

func stomp(enemy):
	if not started or terminal:
		return
	counters.stomps += 1
	if enemy is EnemyInvulnerable:
		counters.reusableStomps += 1
	if enemy is EnemyBigBounce:
		counters.springStomps += 1
	log_event("stomp",{"obstacle":str(enemy.get_path()),"kind":enemy_kind(enemy),"reusable":enemy is EnemyInvulnerable,"power":int(enemy.powerup)})
	if enemy.powerup != Enemy.Powerup.NONE:
		counters.powerAcquisitions += 1
		power_origin = {"obstacle":str(enemy.get_path()),"at":clock,"position":CellarSkin.player.position}
		log_event("power-acquired",{"power":int(enemy.powerup),"obstacle":str(enemy.get_path())})

func _power_use(kind):
	var context = {"power":kind}
	if power_origin != null:
		context["source"] = power_origin.obstacle
		context["delayMs"] = clock-power_origin.at
		context["distanceSinceAcquired"] = CellarSkin.player.position.distance_to(power_origin.position)
	log_event("power-used",context)
	power_origin = null

func died(cause,obstacle,position):
	if not started or terminal:
		return
	if jump_held_ms >= 0:
		release_jump("death")
	counters.deaths += 1
	if row() != null:
		row().deaths += 1
	log_event("death",{"cause":cause,"obstacle":obstacle,"x":position.x,"y":position.y})
	publish()

func retry():
	if started and not terminal:
		counters.freeRetries += 1
		if row() != null:
			row().freeRetries += 1
		log_event("free-retry",{"x":CellarSkin.player.position.x,"y":CellarSkin.player.position.y,"sinceRecentSetbackMs":clock-_last_setback()})
		publish()

func _last_setback():
	for index in range(events.size()-1,-1,-1):
		if events[index].type == "death":
			return events[index].activeMs
	return clock

func complete_stage(map):
	var index = LEVELS.find(map)
	if not started or terminal or index < 0 or stages[index].completed:
		return
	stages[index].completed = true
	stages[index].state = "completed"
	log_event("stage-complete",{"completedMap":map})
	publish()

func finish(outcome):
	if not started or terminal:
		return
	if jump_held_ms >= 0:
		release_jump("campaign-end")
	log_event("campaign-end",{"outcome":outcome})
	terminal = true
	data.status = "completed"
	data.outcome = outcome
	publish()

func publish():
	if not started:
		return
	data.activeMs = clock
	data.currentMap = current
	data.lives = CellarSkin.lives
	data.stages = stages
	data.counters = counters
	data.events = events
	data.paused = external_paused
	if is_instance_valid(CellarSkin.player):
		data.position = {"x":CellarSkin.player.position.x,"y":CellarSkin.player.position.y,"alive":CellarSkin.player.is_active,"doubleJump":CellarSkin.player.multi_jump_enabled,"dash":CellarSkin.player.dash_enabled}
	if OS.has_feature("HTML5"):
		JavaScript.eval("window.__cellarTelemetry="+to_json(data)+";",true)

func _process(delta):
	if OS.has_feature("HTML5"):
		var raw = JavaScript.eval("JSON.stringify((window.__cellarCommands||[]).shift()||null)",true)
		if raw != null and raw != "null":
			var command = parse_json(raw)
			if command is Dictionary:
				_command(command)
	if external_paused:
		get_tree().paused = true
	if started and not terminal and not get_tree().paused and is_instance_valid(CellarSkin.player) and CellarSkin.level == current and CellarSkin.player.is_active and CellarSkin.player.is_input_active:
		clock += delta*1000
		if row() != null:
			row().activeMs += delta*1000
		var position = CellarSkin.player.position
		if has_position:
			var distance = position.distance_to(last_position)
			counters.distance += distance
			counters["movingMs" if distance > 0.01 else "stationaryMs"] += delta*1000
		last_position = position
		has_position = true
		if jump_held_ms >= 0:
			jump_held_ms += delta*1000
		if Input.is_action_just_released("jump"):
			release_jump()
	publish_time += delta
	if publish_time > 0.5:
		publish_time = 0
		publish()

func _command(command):
	var ok = true
	if command.command == "set-paused":
		external_paused = command.value == true
		get_tree().paused = external_paused or FrameFreezer.freeze_count > 0
	elif command.command == "finish-attempt":
		external_paused = true
		get_tree().paused = true
	else:
		ok = false
	publish()
	var result = {"requestId":command.requestId,"command":command.command,"ok":ok,"paused":external_paused}
	if OS.has_feature("HTML5"):
		JavaScript.eval("window.dispatchEvent(new CustomEvent('cellar:command-result',{detail:"+to_json(result)+"}));",true)

func _make_pause_menu():
 var layer = CanvasLayer.new()
 layer.layer = 20
 add_child(layer)
 var font = DynamicFont.new()
 font.font_data = preload("res://Fonts/StylishRegularFont.ttf")
 font.size = 8
 menu_button = Button.new()
 menu_button.text = "Menu"
 menu_button.rect_position = Vector2(277,16)
 menu_button.rect_size = Vector2(38,14)
 menu_button.add_font_override("font",font)
 menu_button.focus_mode = Control.FOCUS_NONE
 menu_button.connect("pressed",self,"_toggle_menu")
 layer.add_child(menu_button)
 pause_panel = Panel.new()
 pause_panel.rect_position = Vector2(95,48)
 pause_panel.rect_size = Vector2(130,86)
 var style = StyleBoxFlat.new()
 style.bg_color = Color("211824")
 style.border_color = Color("8f7059")
 style.set_border_width_all(2)
 pause_panel.add_stylebox_override("panel",style)
 layer.add_child(pause_panel)
 var title = Label.new()
 title.text = "PAUSED"
 title.rect_position = Vector2(47,9)
 title.add_font_override("font",font)
 pause_panel.add_child(title)
 var resume = Button.new()
 resume.text = "Resume"
 resume.rect_position = Vector2(12,28)
 resume.rect_size = Vector2(106,18)
 resume.add_font_override("font",font)
 resume.focus_mode = Control.FOCUS_NONE
 resume.connect("pressed",self,"_toggle_menu")
 pause_panel.add_child(resume)
 sound_button = Button.new()
 sound_button.text = "Sound: On"
 sound_button.rect_position = Vector2(12,53)
 sound_button.rect_size = Vector2(106,18)
 sound_button.add_font_override("font",font)
 sound_button.focus_mode = Control.FOCUS_NONE
 sound_button.connect("pressed",self,"_toggle_sound")
 pause_panel.add_child(sound_button)
 pause_panel.hide()

func _toggle_menu():
 var show_menu = not pause_panel.visible
 pause_panel.visible = show_menu
 external_paused = show_menu
 get_tree().paused = show_menu or FrameFreezer.freeze_count > 0
 if OS.has_feature("HTML5"):
  JavaScript.eval("window.dispatchEvent(new CustomEvent('cellar:menu',{detail:"+str(show_menu).to_lower()+"}));",true)
 publish()

func _toggle_sound():
 var muted = not AudioServer.is_bus_mute(0)
 AudioServer.set_bus_mute(0,muted)
 sound_button.text = "Sound: Off" if muted else "Sound: On"

func _unhandled_key_input(event):
 if event.is_action_pressed("ui_cancel") and not event.is_echo():
  _toggle_menu()
  get_tree().set_input_as_handled()
