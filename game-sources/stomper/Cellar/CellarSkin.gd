extends Node

const CAT = preload("res://Cellar/Assets/cat.png")
const WALLS = preload("res://Cellar/Assets/walls-192x64.png")
const NAILS = preload("res://Cellar/Assets/nails.png")
const SAW = preload("res://Cellar/Assets/saw.png")
const LEVELS = [1,2,3,4,5,6,7,8,9,10,18]
const POWER_VARIANTS = preload("res://Cellar/Assets/power-variants.png")
const CREATURES = preload("res://Cellar/Assets/winged-creatures.png")
const BAT = preload("res://Cellar/Assets/bat.png")
const BEE = preload("res://Cellar/Assets/helmet-bee.png")
const BACKGROUND = preload("res://Cellar/Assets/cellar-background.png")
const FONT_DATA = preload("res://Fonts/StylishRegularFont.ttf")

var scene_id = 0
var level = 0
var player
var base_sprite
var cat
var hud
var finished_label
var progress_label
var lives_label
var end_panel
var lives = 9
var game_over = false
var retry_transition = false
var retry_runs = 0
var outcome = "completed"
var creature_records = []
var elapsed = 0.0
var publish_time = 0.0
var finished = false

func _ready() -> void:
	_make_hud()
	call_deferred("_connect_deaths")

func _frame(texture: Texture, index: int, columns: int, size: int) -> AtlasTexture:
	var frame = AtlasTexture.new()
	frame.atlas = texture
	frame.region = Rect2((index%columns)*size,int(index/columns)*size,size,size)
	return frame

func _make_hud() -> void:
	var layer = CanvasLayer.new()
	layer.layer = 7
	add_child(layer)
	hud = Control.new()
	layer.add_child(hud)
	var bar = ColorRect.new()
	bar.rect_size = Vector2(320,14)
	bar.color = Color("211824")
	hud.add_child(bar)
	var font = DynamicFont.new()
	font.font_data = FONT_DATA
	font.size = 8
	var label = Label.new()
	label.text = "Cellar Stray"
	label.rect_position = Vector2(6,2)
	label.add_font_override("font",font)
	label.add_color_override("font_color",Color("e8d9ba"))
	bar.add_child(label)
	progress_label = Label.new()
	progress_label.rect_position = Vector2(125,2)
	progress_label.add_font_override("font",font)
	bar.add_child(progress_label)
	lives_label = Label.new()
	lives_label.rect_position = Vector2(170,2)
	lives_label.add_font_override("font",font)
	bar.add_child(lives_label)
	var retry_button = Button.new()
	retry_button.text = "Retry level [R]"
	retry_button.focus_mode = Control.FOCUS_NONE
	retry_button.add_font_override("font",font)
	retry_button.rect_position = Vector2(245,0)
	retry_button.connect("pressed",self,"retry_level")
	bar.add_child(retry_button)
	retry_button.rect_size = Vector2(74,14)
	finished_label = Label.new()
	finished_label.text = "Cellar run complete!"
	finished_label.rect_position = Vector2(40,62)
	finished_label.rect_size = Vector2(240,48)
	finished_label.align = Label.ALIGN_CENTER
	var large = DynamicFont.new()
	large.font_data = FONT_DATA
	large.size = 12
	finished_label.add_font_override("font",large)
	finished_label.add_color_override("font_color",Color("ffe6b1"))
	hud.add_child(finished_label)
	finished_label.hide()
	_make_end_panel(font)

func _process(delta: float) -> void:
	var scene = get_tree().current_scene
	if scene == null:
		return
	if scene.get_instance_id() != scene_id:
		scene_id = scene.get_instance_id()
		var file = scene.filename
		level = 0
		for i in LEVELS:
			if file == "res://Levels/Level%d.tscn" % i:
				level = i
		hud.visible = level > 0
		finished = false
		finished_label.hide()
		elapsed = 0
		creature_records = []
		player = null
		cat = null
		if level > 0:
			LevelManager.current_level = level
			VisualServer.set_default_clear_color(Color("160f19"))
			_make_background(scene)
			_skin_nodes(scene)
			CellarTelemetry.enter_stage(level,scene)
			retry_transition = false
			if level == 1 and scene.has_node("Label"):
				scene.get_node("Label").text = "Move with A/D or the left/right arrows.\nTap W/Space: short jump. Hold: higher jump.\n\nR: retry this level without losing a life."
	if level <= 0:
		return
	progress_label.text = "%d/11" % (LEVELS.find(level)+1)
	lives_label.text = "Lives: %d/9" % lives
	if is_instance_valid(player) and is_instance_valid(cat):
		if cat.animation != base_sprite.animation:
			cat.play(base_sprite.animation)
		cat.flip_h = base_sprite.flip_h
		base_sprite.modulate = Color("c435ca") if player.dash_enabled else Color("3bca35") if player.multi_jump_enabled else Color.white
		if not finished and not game_over and not get_tree().paused:
			elapsed += delta
	publish_time += delta
	if publish_time > 0.1:
		publish_time = 0
		_publish_state()

func _skin_nodes(node: Node) -> void:
	if node is TileMap:
		var tiles = node.tile_set.duplicate(true)
		tiles.tile_set_texture(0,WALLS)
		node.tile_set = tiles
	elif node is Player:
		player = node
		base_sprite = node.get_node("AnimatedSprite")
		base_sprite.self_modulate = Color(1,1,1,0)
		cat = AnimatedSprite.new()
		cat.name = "CellarCat"
		cat.scale = Vector2(0.8,0.8)
		cat.position = Vector2(0,-1.2)
		var frames = SpriteFrames.new()
		frames.remove_animation("default")
		var sequences = {"Idle":[],"Run":[2,3,4,5],"Jump":[6],"Fall":[7],"Land":[8],"Dash":[9]}
		for _i in range(30):
			sequences["Idle"].append(0)
		sequences["Idle"].append(1)
		sequences["Idle"].append(1)
		for animation in sequences:
			frames.add_animation(animation)
			frames.set_animation_loop(animation,animation in ["Idle","Run"])
			frames.set_animation_speed(animation,9 if animation == "Run" else 12)
			for index in sequences[animation]:
				frames.add_frame(animation,_frame(CAT,index,5,32))
		cat.frames = frames
		base_sprite.add_child(cat)
		cat.play("Idle")
	elif node is Enemy:
		_skin_enemy(node)
	elif node is Saw:
		var sprite = node.get_node("PathFollow2D/AnimatedSprite")
		var frames = sprite.frames.duplicate(true)
		for animation in frames.get_animation_names():
			for i in range(frames.get_frame_count(animation)):
				var old = frames.get_frame(animation,i)
				if old is AtlasTexture:
					var frame = old.duplicate()
					frame.atlas = SAW
					frames.set_frame(animation,i,frame)
		sprite.frames = frames
	elif node is Sprite and node.texture and node.texture.resource_path == "res://spikes.png":
		node.texture = NAILS
	if level in [10,18] and node.has_node("Area2D") and node.has_node("AnimatedSprite") and node.get_script() and node.get_script().resource_path in ["res://World/Goal.gd","res://World/FinalGoal.gd"]:
		var area = node.get_node("Area2D")
		if area.is_connected("body_entered",node,"_on_body_entered"):
			area.disconnect("body_entered",node,"_on_body_entered")
		area.connect("body_entered",self,"_last_goal",[node])
	for child in node.get_children():
		_skin_nodes(child)

func _skin_enemy(enemy: Enemy) -> void:
	var texture = BAT
	var kind = "bat"
	var original_height = 16.0
	if enemy is EnemyInvulnerable:
		texture = BEE
		kind = "helmet-bee"
		original_height = 18
	elif enemy is EnemyBigBounce:
		texture = CREATURES
		kind = "winged-flea"
		original_height = 20
	if enemy.powerup == Enemy.Powerup.DOUBLE_JUMP:
		texture = POWER_VARIANTS
		kind = "moth"
	elif enemy.powerup == Enemy.Powerup.DASH:
		texture = POWER_VARIANTS
		kind = "dragonfly"
	var sprite = enemy.get_node("PathFollow2D/AnimatedSprite")
	sprite.modulate = Color.white
	var frames = SpriteFrames.new()
	frames.remove_animation("default")
	frames.add_animation("Default")
	frames.set_animation_speed("Default",8)
	for i in ([0,1] if kind == "helmet-bee" else [0,1,2,3]):
		frames.add_frame("Default",_power_frame(i,kind,enemy is EnemyInvulnerable) if texture == POWER_VARIANTS else _bee_frame(i) if kind == "helmet-bee" else _creature_frame(i,0 if kind == "winged-flea" else 1) if texture == CREATURES else _frame(texture,i,4,32))
	if kind == "helmet-bee":
		frames.add_animation("Bounce")
		frames.set_animation_loop("Bounce",false)
		frames.set_animation_speed("Bounce",12)
		for i in [2,3]:
			frames.add_frame("Bounce",_bee_frame(i))
		sprite.connect("animation_finished",self,"_bee_animation_finished",[sprite])
	if enemy is EnemyInvulnerable and kind != "helmet-bee":
		frames.add_animation("Bounce")
		frames.set_animation_loop("Bounce",false)
		frames.set_animation_speed("Bounce",16)
		for i in [2,3,0]:
			frames.add_frame("Bounce",_power_frame(i,kind,true) if texture == POWER_VARIANTS else _frame(texture,i,4,32))
		sprite.connect("animation_finished",self,"_bee_animation_finished",[sprite])
	sprite.frames = frames
	sprite.scale = Vector2.ONE*(22.0/(POWER_VARIANTS.get_height()/4.0) if texture == POWER_VARIANTS else 28.0/BEE.get_height() if kind == "helmet-bee" else (18.0 if kind == "dragonfly" else 28.0)/(CREATURES.get_height()/2.0) if texture == CREATURES else original_height/28.0)
	sprite.play("Default")
	creature_records.append({"node":enemy,"kind":kind,"reusable":enemy is EnemyInvulnerable})

func _last_goal(body: Node,goal: Node) -> void:
	if not body is Player or finished:
		return
	if level == 10:
		StatTracker.complete_level(10)
		LevelManager.completed_levels["10"] = "Completed"
		_go_level(18)
		return
	finished = true
	AudioPlayer.play_sound(AudioPlayer.GOAL)
	StatTracker.complete_level(18)
	LevelManager.completed_levels["18"] = "Completed"
	goal.get_node("AnimatedSprite").animation = "Active"
	body.is_input_active = false
	body.is_active = false
	finished_label.show()
	CellarTelemetry.finish("win")
	_publish_state()

func _go_level(number: int) -> void:
	get_tree().paused = false
	LevelManager.current_level = number
	Events.emit_signal("disable_low_pass")
	SceneChanger.change_scene("res://Levels/Level%d.tscn" % number,0)

func _unhandled_key_input(event: InputEventKey) -> void:
	if event.pressed and not event.echo and event.scancode == KEY_R:
		retry_level()
		get_tree().set_input_as_handled()

func _publish_state() -> void:
	if not OS.has_feature("HTML5") or not is_instance_valid(player):
		return
	var creatures = []
	for record in creature_records:
		if is_instance_valid(record.node):
			creatures.append({"kind":record.kind,"reusable":record.reusable,"stomped":record.node.is_stomped,"x":record.node.get_node("PathFollow2D").global_position.x,"y":record.node.get_node("PathFollow2D").global_position.y})
	var state = {"level":level,"x":player.position.x,"y":player.position.y,"active":player.is_active,"animation":base_sprite.animation,"elapsed":elapsed,"deaths":StatTracker.deaths,"finished":finished,"game_over":game_over,"lives":lives,"outcome":outcome,"retry_runs":retry_runs,"levels_completed":StatTracker.levels_completed.size(),"min_jump":player.min_jump_enabled,"double_jump":player.multi_jump_enabled,"dash":player.dash_enabled,"cat_color":base_sprite.modulate.to_html(false),"enemies":creatures}
	JavaScript.eval("window.__cellarState = " + to_json(state) + ";",true)

func _bee_frame(index: int) -> AtlasTexture:
	var frame = AtlasTexture.new()
	frame.atlas = BEE
	var width = BEE.get_width()/4.0
	frame.region = Rect2(index*width,0,width,BEE.get_height())
	return frame

func _bee_animation_finished(sprite: AnimatedSprite) -> void:
	if is_instance_valid(sprite) and sprite.animation == "Bounce":
		sprite.play("Default")

func _make_background(scene: Node) -> void:
	var layer = CanvasLayer.new()
	layer.layer = -20
	scene.add_child(layer)
	var backdrop = TextureRect.new()
	backdrop.texture = BACKGROUND
	backdrop.rect_size = Vector2(320,180)
	backdrop.expand = true
	backdrop.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	backdrop.mouse_filter = Control.MOUSE_FILTER_IGNORE
	backdrop.modulate = Color(0.65,0.60,0.72,1)
	layer.add_child(backdrop)

func _creature_frame(index: int,row: int) -> AtlasTexture:
	var frame = AtlasTexture.new()
	frame.atlas = CREATURES
	var size = Vector2(CREATURES.get_width()/4.0,CREATURES.get_height()/2.0)
	frame.region = Rect2(Vector2(index*size.x,row*size.y),size)
	return frame

func _power_frame(index: int,kind: String,armored: bool) -> AtlasTexture:
	var frame = AtlasTexture.new()
	frame.atlas = POWER_VARIANTS
	var size = Vector2(POWER_VARIANTS.get_width()/4.0,POWER_VARIANTS.get_height()/4.0)
	var row = (2 if kind == "dragonfly" else 0)+(1 if armored else 0)
	frame.region = Rect2(Vector2(index*size.x,row*size.y),size)
	return frame

func _connect_deaths() -> void:
	if Events.is_connected("player_died",LevelManager,"_on_player_died"):
		Events.disconnect("player_died",LevelManager,"_on_player_died")
	Events.connect("player_died",self,"_on_cat_died")

func _on_cat_died() -> void:
	if game_over or finished:
		return
	lives = max(0,lives-1)
	if lives == 0:
		game_over = true
		outcome = "loss"
		CellarTelemetry.finish("loss")
		end_panel.show()
		call_deferred("_publish_state")
	else:
		LevelManager._on_player_died()

func retry_level() -> void:
	if game_over or finished or retry_transition or not is_instance_valid(player) or not player.is_active:
		return
	CellarTelemetry.retry()
	retry_transition = true
	player.is_input_active = false
	_go_level(level)

func _make_end_panel(font: DynamicFont) -> void:
	end_panel = Panel.new()
	end_panel.rect_position = Vector2(65,47)
	end_panel.rect_size = Vector2(190,94)
	var style = StyleBoxFlat.new()
	style.bg_color = Color("211824")
	style.border_color = Color("b6956e")
	style.set_border_width_all(1)
	end_panel.add_stylebox_override("panel",style)
	hud.add_child(end_panel)
	var title = Label.new()
	title.text = "Nine lives used up"
	title.rect_position = Vector2(14,10)
	title.add_font_override("font",font)
	end_panel.add_child(title)
	var note = Label.new()
	note.text = "Try the cellar again from level 1."
	note.rect_position = Vector2(14,27)
	note.add_font_override("font",font)
	end_panel.add_child(note)
	for i in range(2):
		var button = Button.new()
		button.text = "Retry game" if i == 0 else "Finish run"
		button.focus_mode = Control.FOCUS_NONE
		button.add_font_override("font",font)
		button.rect_position = Vector2(14+i*85,57)
		button.connect("pressed",self,"_retry_game" if i == 0 else "_finish_loss")
		end_panel.add_child(button)
	end_panel.hide()

func _retry_game() -> void:
	if not game_over:
		return
	if OS.has_feature("HTML5") and JavaScript.eval("parent!==window&&new URLSearchParams(location.search).get('collection')==='1'",true):
		JavaScript.eval("window.dispatchEvent(new CustomEvent('collection:restart-request'));",true)
		return
	CellarTelemetry.begin()
	StatTracker.deaths = 0
	retry_runs += 1
	lives = 9
	game_over = false
	finished = false
	outcome = "completed"
	StatTracker.levels_completed.clear()
	LevelManager.completed_levels.clear()
	end_panel.hide()
	Events.emit_signal("disable_low_pass")
	_go_level(1)

func _finish_loss() -> void:
	if not game_over or finished:
		return
	finished = true
	_publish_state()
