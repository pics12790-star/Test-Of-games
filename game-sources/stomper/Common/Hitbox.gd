extends Area2D

func _ready():
	connect("body_entered", self, "_on_Hitbox_body_entered")

func _on_Hitbox_body_entered(body):
	if body is Player:
		var node2d := owner as Node2D
		node2d.z_index = 2
		var cause = "saw" if node2d is Saw else "contact" if node2d is Enemy else "spikes" if node2d.name.begins_with("Spikes") else "unknown"
		body.player_die(cause,str(node2d.get_path()))
