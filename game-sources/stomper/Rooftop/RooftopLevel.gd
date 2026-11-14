extends Node2D

const PLAYER = preload("res://Player/Player.tscn")
const CAT_PLAYER = preload("res://Rooftop/RooftopPlayer.gd")
const ENEMY = preload("res://Enemy/Enemy.tscn")
const CAT = preload("res://Rooftop/Assets/cat.png")
const PIGEON = preload("res://Rooftop/Assets/pigeon.png")
const ROOF = preload("res://Rooftop/Assets/roof.png")
const BRICK = preload("res://Rooftop/Assets/brick.png")
const CHIMNEY = preload("res://Rooftop/Assets/chimney.png")
const FLAG = preload("res://Rooftop/Assets/exit-flag.png")
const SKYLINE = preload("res://Rooftop/Assets/skyline.png")
const FONT_DATA = preload("res://Fonts/StylishRegularFont.ttf")
const WIDTH = 1024.0

var player
var cat
var base_sprite
var camera
var skyline
var birds = []
var elapsed = 0.0
var paused = false
var completed = false
var time_label
var pause_button
var panel
var panel_title
var panel_detail
var resume_button
var export_clock = 0.0

func _ready() -> void:
	pause_mode = Node.PAUSE_MODE_PROCESS
	LevelManager.current_level = 1
	Events.emit_signal("disable_low_pass")
	_make_background()
	# Short, authored tutorial route. Each gap is within the original jump range.
	for ledge in [[0,136,160],[192,120,128],[352,104,144],[528,128,128],[688,112,144],[864,96,160]]:
		_make_ledge(ledge[0], ledge[1], ledge[2])
	_make_wall(-8)
	_make_wall(1032)
	_make_chimney(Vector2(100,136))
	_make_chimney(Vector2(440,104))
	_make_chimney(Vector2(778,112))
	_make_player()
	_make_bird(Vector2(248,112), 32.0)
	_make_bird(Vector2(724,104), 40.0)
	_make_bird(Vector2(910,88), 32.0)
	_make_goal()
	_make_ui()
	_publish_state()

func _make_background() -> void:
	var layer = CanvasLayer.new()
	layer.layer = -5
	add_child(layer)
	skyline = Sprite.new()
	skyline.texture = SKYLINE
	skyline.centered = false
	skyline.scale = Vector2(0.704,0.704)
	layer.add_child(skyline)

func _make_ledge(x: float, y: float, width: float) -> void:
	var body = StaticBody2D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	body.position = Vector2(x,y)
	var shape = CollisionShape2D.new()
	var rectangle = RectangleShape2D.new()
	rectangle.extents = Vector2(width/2.0,80)
	shape.shape = rectangle
	shape.position = Vector2(width/2.0,80)
	body.add_child(shape)
	add_child(body)
	for col in range(int(width/16)):
		for row in range(int(ceil((200-y)/16.0))):
			var tile = Sprite.new()
			tile.texture = ROOF if row == 0 else BRICK
			tile.centered = false
			tile.scale = Vector2(0.5,0.5)
			tile.position = Vector2(col*16,row*16)
			body.add_child(tile)

func _make_wall(x: float) -> void:
	var body = StaticBody2D.new()
	body.collision_layer = 1
	var collider = CollisionShape2D.new()
	var shape = RectangleShape2D.new()
	shape.extents = Vector2(8,200)
	collider.shape = shape
	body.position = Vector2(x,90)
	body.add_child(collider)
	add_child(body)

func _make_chimney(pos: Vector2) -> void:
	var sprite = Sprite.new()
	sprite.texture = CHIMNEY
	sprite.scale = Vector2(0.75,0.75)
	sprite.position = pos + Vector2(0,-12)
	sprite.z_index = -1
	add_child(sprite)

func _atlas_frame(texture: Texture, index: int, columns: int, size: int) -> AtlasTexture:
	var frame = AtlasTexture.new()
	frame.atlas = texture
	frame.region = Rect2((index%columns)*size, int(index/columns)*size, size, size)
	return frame

func _make_player() -> void:
	player = PLAYER.instance()
	player.set_script(CAT_PLAYER)
	player.position = Vector2(36,128)
	player.pause_mode = Node.PAUSE_MODE_STOP
	add_child(player)
	player.get_node("AnchorCamera2D").set_physics_process(false)
	player.get_node("AnchorCamera2D").current = false
	camera = Camera2D.new()
	camera.position = Vector2(160,90)
	camera.current = true
	add_child(camera)
	base_sprite = player.get_node("AnimatedSprite")
	# Self modulation hides only the old bitmap, retaining its squash/stretch driver.
	base_sprite.self_modulate = Color(1,1,1,0)
	cat = AnimatedSprite.new()
	cat.scale = Vector2(0.8,0.8)
	cat.position = Vector2(0,-1.2)
	var frames = SpriteFrames.new()
	frames.remove_animation("default")
	var sequences = {"Idle":[],"Run":[2,3,4,5],"Jump":[6],"Fall":[7],"Land":[8],"Dash":[9]}
	for _i in range(30):
		sequences["Idle"].append(0)
	sequences["Idle"].append(1)
	sequences["Idle"].append(1)
	for name in sequences:
		frames.add_animation(name)
		frames.set_animation_speed(name, 9.0 if name == "Run" else 12.0)
		frames.set_animation_loop(name, name in ["Idle","Run"])
		for index in sequences[name]:
			frames.add_frame(name,_atlas_frame(CAT,index,5,32))
	cat.frames = frames
	base_sprite.add_child(cat)
	cat.play("Idle")

func _make_bird(pos: Vector2, distance: float) -> void:
	var bird = ENEMY.instance()
	var curve = Curve2D.new()
	curve.add_point(Vector2.ZERO)
	curve.add_point(Vector2(distance,0))
	bird.curve = curve
	bird.position = pos
	bird.movement_type = Enemy.MovementType.BOUNCE
	bird.speed = 0.65
	bird.pause_mode = Node.PAUSE_MODE_STOP
	add_child(bird)
	var frames = SpriteFrames.new()
	frames.remove_animation("default")
	frames.add_animation("Default")
	frames.set_animation_speed("Default",5)
	for i in range(4):
		frames.add_frame("Default",_atlas_frame(PIGEON,i,4,24))
	var sprite = bird.get_node("PathFollow2D/AnimatedSprite")
	sprite.frames = frames
	sprite.scale = Vector2(0.75,0.75)
	sprite.position = Vector2(0,0.5)
	sprite.play("Default")
	birds.append(bird)

func _make_goal() -> void:
	var flag = Sprite.new()
	flag.texture = FLAG
	flag.position = Vector2(978,84)
	flag.scale = Vector2(0.75,0.75)
	add_child(flag)
	var goal = Area2D.new()
	goal.position = Vector2(978,82)
	goal.collision_layer = 0
	goal.collision_mask = 2
	var shape = CollisionShape2D.new()
	var rect = RectangleShape2D.new()
	rect.extents = Vector2(9,18)
	shape.shape = rect
	goal.add_child(shape)
	goal.connect("body_entered",self,"_on_goal")
	add_child(goal)

func _font(size: int) -> DynamicFont:
	var font = DynamicFont.new()
	font.font_data = FONT_DATA
	font.size = size
	return font

func _label(text: String, rect: Rect2, size: int = 8) -> Label:
	var label = Label.new()
	label.text = text
	label.rect_position = rect.position
	label.rect_size = rect.size
	label.add_font_override("font",_font(size))
	label.add_color_override("font_color",Color("fff1da"))
	return label

func _button(text: String, rect: Rect2, method: String) -> Button:
	var button = Button.new()
	button.text = text
	button.rect_position = rect.position
	button.rect_size = rect.size
	button.add_font_override("font",_font(8))
	button.add_color_override("font_color",Color("fff1da"))
	for state in ["normal","hover","pressed","focus"]:
		var style = StyleBoxFlat.new()
		style.bg_color = Color("3c3542") if state != "hover" else Color("674653")
		style.set_border_width_all(1)
		style.border_color = Color("957d80")
		button.add_stylebox_override(state,style)
	button.connect("pressed",self,method)
	return button

func _make_ui() -> void:
	var layer = CanvasLayer.new()
	layer.layer = 6
	add_child(layer)
	var top = ColorRect.new()
	top.rect_size = Vector2(320,18)
	top.color = Color("282b3b")
	layer.add_child(top)
	top.add_child(_label("Rooftop Stray",Rect2(7,2,130,15),11))
	time_label = _label("",Rect2(151,4,106,12),8)
	top.add_child(time_label)
	pause_button = _button("Pause",Rect2(273,3,40,12),"toggle_pause")
	top.add_child(pause_button)
	var bottom = ColorRect.new()
	bottom.rect_position = Vector2(0,163)
	bottom.rect_size = Vector2(320,17)
	bottom.color = Color("282b3b")
	layer.add_child(bottom)
	bottom.add_child(_label("ARROWS move   SPACE jump / stomp   R retry",Rect2(8,3,304,12),8))
	panel = Panel.new()
	panel.rect_position = Vector2(64,43)
	panel.rect_size = Vector2(192,91)
	var style = StyleBoxFlat.new()
	style.bg_color = Color("282b3b")
	style.set_border_width_all(1)
	style.border_color = Color("e6a06d")
	panel.add_stylebox_override("panel",style)
	layer.add_child(panel)
	panel_title = _label("Paused",Rect2(8,9,176,19),15)
	panel_title.align = Label.ALIGN_CENTER
	panel.add_child(panel_title)
	panel_detail = _label("Hop across the roofs. Land on pigeons.",Rect2(8,33,176,15),8)
	panel_detail.align = Label.ALIGN_CENTER
	panel.add_child(panel_detail)
	resume_button = _button("Resume",Rect2(14,60,76,18),"toggle_pause")
	panel.add_child(resume_button)
	panel.add_child(_button("Restart",Rect2(101,60,76,18),"_restart"))
	panel.hide()

func _unhandled_key_input(event: InputEventKey) -> void:
	if not event.pressed or event.echo:
		return
	if event.scancode == KEY_ESCAPE or event.scancode == KEY_P:
		toggle_pause()
		get_tree().set_input_as_handled()
	elif event.scancode == KEY_R:
		call_deferred("_restart")
		get_tree().set_input_as_handled()

func toggle_pause() -> void:
	if completed:
		return
	paused = not paused
	get_tree().paused = paused
	panel.visible = paused
	pause_button.text = "Resume" if paused else "Pause"
	_publish_state()

func _restart() -> void:
	get_tree().paused = false
	get_tree().reload_current_scene()

func _on_goal(body: Node) -> void:
	if body != player or completed:
		return
	completed = true
	player.is_input_active = false
	player.is_active = false
	base_sprite.animation = "Idle"
	AudioPlayer.play_sound(AudioPlayer.GOAL)
	StatTracker.complete_level(1)
	panel_title.text = "Roof run complete"
	panel_detail.text = "%d pigeons bounced  /  %s" % [_bounced(),_time_string()]
	resume_button.hide()
	panel.show()
	pause_button.disabled = true
	_publish_state()

func _bounced() -> int:
	var count = 0
	for bird in birds:
		if not is_instance_valid(bird) or bird.is_stomped:
			count += 1
	return count

func _time_string() -> String:
	return "%d:%02d" % [int(elapsed)/60,int(elapsed)%60]

func _process(delta: float) -> void:
	if not is_instance_valid(player):
		return
	if paused and not get_tree().paused:
		get_tree().paused = true
	if not paused and not completed and not get_tree().paused:
		elapsed += delta
		camera.position.x = clamp(player.position.x,160,WIDTH-160)
		skyline.position.x = -clamp((player.position.x-160)/(WIDTH-320),0,1)*130
		if player.position.y > 210 and player.is_active:
			player.player_die()
	if cat.animation != base_sprite.animation:
		cat.play(base_sprite.animation)
	cat.flip_h = base_sprite.flip_h
	time_label.text = "%s  /  Deaths %d" % [_time_string(),StatTracker.deaths]
	export_clock += delta
	if export_clock >= 0.1:
		export_clock = 0
		_publish_state()

func _publish_state() -> void:
	if OS.has_feature("HTML5") and is_instance_valid(player):
		# Read-only browser diagnostics for checking the real keyboard-driven route.
		var state = {"scene":"rooftop-first-level","x":player.position.x,"y":player.position.y,"vx":player.velocity.x,"vy":player.velocity.y,"active":player.is_active,"paused":paused,"completed":completed,"elapsed":elapsed,"deaths":StatTracker.deaths,"bounced":_bounced(),"animation":base_sprite.animation}
		JavaScript.eval("window.__rooftopState = " + to_json(state) + ";",true)
